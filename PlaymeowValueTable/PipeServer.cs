using System;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace PlaymeowValueTable;

// One request per connection: the client writes one JSON line {op, args} and reads one line {status, body}.
// CurrentUserOnly restricts the pipe to this Windows account.
public static class PipeServer
{
    // Must match PIPE_PREFIX in the app's src-tauri/src/main.rs and mcp/src/pipe.ts.
    public const string Prefix = "PlaymeowValueTable-";
    const int Instances = 4;
    // The app's shared/titles.ts (BATCH_BYTES) keeps each titles batch under this.
    const int MaxRequest = 64 * 1024;
    const int IoTimeoutMs = 5000;
    const int MainThreadTimeoutMs = 3000;
    const int RetryDelayMs = 1000;

    public static string Start()
    {
        using var self = Process.GetCurrentProcess();
        var name = $"{Prefix}{self.ProcessName}-{self.Id}";
        for (var i = 0; i < Instances; i++) _ = Task.Run(() => Loop(name));
        return name;
    }

    static async Task Loop(string name)
    {
        var reported = false;
        while (true)
        {
            NamedPipeServerStream pipe;
            try
            {
                pipe = new NamedPipeServerStream(name, PipeDirection.InOut, Instances, PipeTransmissionMode.Byte,
                    PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
                reported = false;
            }
            catch (Exception e)
            {
                if (!reported) Plugin.Log.LogWarning($"Pipe instance could not be created, retrying: {e.Message}");
                reported = true;
                await Task.Delay(RetryDelayMs);
                continue;
            }
            // Dispose, not Disconnect: DisconnectNamedPipe discards a response the client has not read yet.
            using (pipe)
            {
                try
                {
                    await pipe.WaitForConnectionAsync();
                    await Serve(pipe);
                }
                catch (Exception e) when (e is IOException or OperationCanceledException) { }
                catch (Exception e) { Plugin.Log.LogWarning($"Pipe request failed: {e}"); }
            }
        }
    }

    static async Task Serve(NamedPipeServerStream pipe)
    {
        // An oversized request gets no reply: the client is still blocked writing it, so a reply would deadlock.
        var line = await ReadLine(pipe);
        if (line == null) return;
        var (status, body) = Handle(line);
        using var timeout = new CancellationTokenSource(IoTimeoutMs);
        await pipe.WriteAsync(Encoding.UTF8.GetBytes($"{{\"status\":{status},\"body\":{body}}}\n"), timeout.Token);
    }

    // Null when the line is longer than MaxRequest; throws on timeout or when the client hangs up mid-line.
    static async Task<string> ReadLine(Stream pipe)
    {
        using var timeout = new CancellationTokenSource(IoTimeoutMs);
        var buffer = new byte[MaxRequest + 1];
        var length = 0;
        while (length < buffer.Length)
        {
            var n = await pipe.ReadAsync(buffer.AsMemory(length), timeout.Token);
            if (n == 0) throw new EndOfStreamException();
            var newline = Array.IndexOf(buffer, (byte)'\n', length, n);
            if (newline >= 0) return Encoding.UTF8.GetString(buffer, 0, newline);
            length += n;
        }
        return null;
    }

    static (int, string) Handle(string line)
    {
        ApiRequest req;
        try
        {
            using var doc = JsonDocument.Parse(line);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("op", out var op) || op.ValueKind != JsonValueKind.String)
                return (400, Error("bad-request"));
            req = new ApiRequest(op.GetString(), root.TryGetProperty("args", out var args) ? args.Clone() : default);
        }
        catch (JsonException) { return (400, Error("bad-json")); }
        ApiResponse res;
        if (!Api.NeedsMainThread(req.Op)) res = Api.Handle(req);
        else if (!MainThread.TryRun(() => Api.Handle(req), MainThreadTimeoutMs, out res)) return (503, Error("game-busy"));
        return (res.Status, res.Json);
    }

    static string Error(string code) => $"{{\"error\":\"{code}\"}}";
}
