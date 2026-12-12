using System;
using System.Collections.Concurrent;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;

namespace PlaymeowValueTable;

// Every IL2CPP / game-state access happens on Unity's main thread; pipe threads only enqueue and wait (Api.NeedsMainThread aside).
public static class MainThread
{
    static readonly ConcurrentQueue<Work> Queue = new();

    sealed class Work
    {
        // 0 queued, 1 running, 2 cancelled
        public int State;
        public Func<object> Body;
        public readonly TaskCompletionSource<object> Done = new(TaskCreationOptions.RunContinuationsAsynchronously);
    }

    public static bool TryRun<T>(Func<T> body, int timeoutMs, out T result)
    {
        var work = new Work { Body = () => body() };
        Queue.Enqueue(work);
        if (!work.Done.Task.Wait(timeoutMs))
        {
            // Not started yet: cancel so a write can never land after the caller was told it failed.
            if (Interlocked.CompareExchange(ref work.State, 2, 0) == 0)
            {
                result = default;
                return false;
            }
            work.Done.Task.Wait();
        }
        result = (T)work.Done.Task.Result;
        return true;
    }

    internal static void Drain()
    {
        while (Queue.TryDequeue(out var work))
        {
            if (Interlocked.CompareExchange(ref work.State, 1, 0) != 0) continue;
            try { work.Done.SetResult(work.Body()); }
            catch (Exception e) { work.Done.SetException(e); }
        }
    }
}

public class MainThreadPump : MonoBehaviour
{
    public MainThreadPump(IntPtr ptr) : base(ptr) { }

    void Update() => MainThread.Drain();
}
