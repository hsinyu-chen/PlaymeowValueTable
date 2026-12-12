import { Component } from '@angular/core';

/** Column headings of a cell list (pins, settings, search results); the first heading is the list's own name, given as content. */
@Component({
  selector: 'tr[app-list-head]',
  template: '<th class="group"><ng-content /></th><th>表</th><th>列</th><th>欄位</th><th>值</th><th></th>',
  host: { class: 'list-head' },
})
export class ListHead {}
