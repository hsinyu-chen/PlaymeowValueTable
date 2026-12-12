import { Component } from '@angular/core';

/** Column headings of a cell list (pins, settings, search results); the first heading is the list's own name, given as content. */
@Component({
  selector: 'tr[app-list-head]',
  template: '<th class="group"><ng-content /></th><th i18n>表</th><th i18n>列</th><th i18n>欄位</th><th i18n>值</th><th></th>',
  host: { class: 'list-head' },
})
export class ListHead {}
