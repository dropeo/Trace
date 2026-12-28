import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { CommitList } from './commit-list';
import { Commit } from './github';

it('opens the files of one commit, not those of its copy in a fork', () => {
  const commit = (repo: string): Commit => ({
    sha: 'a1', repo, author: 'ana', date: new Date(2026, 1, 1), message: 'm', url: '', files: [{ path: 'x.ts', additions: 1, deletions: 0 }],
  });
  const fixture = TestBed.createComponent(CommitList);
  fixture.componentRef.setInput('commits', [commit('ana/x'), commit('bia/x')]);
  fixture.componentRef.setInput('colors', new Map());
  fixture.detectChanges();
  const page = fixture.nativeElement as HTMLElement;
  page.querySelector<HTMLButtonElement>('button.link')!.click();
  fixture.detectChanges();
  expect(page.querySelectorAll('.files')).toHaveLength(1);
});
