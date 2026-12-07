import { DatePipe, SlicePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { switchMap, timer } from 'rxjs';
import { AuditLog } from '../../core/models/transaction.model';
import { AdminService } from '../../core/services/admin.service';

@Component({
  selector: 'app-audit',
  imports: [DatePipe, SlicePipe],
  template: `
    <div class="card wide">
      <h2>Audit trail</h2>
      <p class="hint">Who did what, and when. Newest first. Refreshes every 5 seconds.</p>
      <input placeholder="Search by payment id, name or action" (input)="setSearch($event)" />

      @if (error()) {
        <p class="error">{{ error() }}</p>
      } @else if (loading()) {
        <p>Loading…</p>
      } @else if (visible().length === 0) {
        <p>No entries found.</p>
      } @else {
        <table>
          <thead>
            <tr><th>Time</th><th>Action</th><th>Who</th><th>What happened</th><th>Payment</th></tr>
          </thead>
          <tbody>
            @for (l of visible(); track l.id) {
              <tr>
                <td>{{ l.occurredAt | date: 'dd MMM, HH:mm:ss' }}</td>
                <td><span class="badge" [attr.data-status]="tone(l.action)">{{ l.action }}</span></td>
                <td>{{ l.actor }}</td>
                <td>{{ l.summary }}</td>
                <td>{{ l.entityId | slice: 0 : 8 }}</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </div>
  `,
})
export class AuditComponent implements OnInit {
  private admin = inject(AdminService);
  private destroyRef = inject(DestroyRef);

  logs = signal<AuditLog[]>([]);
  search = signal('');
  loading = signal(true);
  error = signal('');

  visible = computed(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) {
      return this.logs();
    }
    return this.logs().filter(l =>
      [l.action, l.actor, l.summary, l.entityId ?? ''].some(v => v.toLowerCase().includes(q)),
    );
  });

  ngOnInit() {
    timer(0, 5000)
      .pipe(
        switchMap(() => this.admin.auditLogs()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: rows => {
          this.logs.set(rows);
          this.loading.set(false);
        },
        error: e => {
          this.error.set(e.error?.message ?? 'Could not load the audit trail');
          this.loading.set(false);
        },
      });
  }

  setSearch(event: Event) {
    this.search.set((event.target as HTMLInputElement).value);
  }

  // picks a colour for the action badge: green, red or yellow
  tone(action: string): string {
    if (action.endsWith('SUCCEEDED') || action.endsWith('APPROVED')) {
      return 'SUCCESS';
    }
    if (action.endsWith('FAILED') || action.endsWith('REJECTED')) {
      return 'FAILED';
    }
    return 'PENDING';
  }
}