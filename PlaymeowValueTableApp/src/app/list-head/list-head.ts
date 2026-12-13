import { Component } from '@angular/core';

/** Headings of a cell list (settings, pins, search results): the group name, given as content, on its own line above the column names. */
@Component({
  selector: '[app-list-head]',
  templateUrl: './list-head.html',
  host: { class: 'list-head' },
})
export class ListHead {}
