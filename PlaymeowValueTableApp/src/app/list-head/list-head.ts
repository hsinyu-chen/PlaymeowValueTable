import { Component } from '@angular/core';

/** Column headings of a cell list (settings, pins, search results); the group name, given as content, heads its controls. */
@Component({
  selector: '[app-list-head]',
  templateUrl: './list-head.html',
  host: { class: 'list-head' },
})
export class ListHead {}
