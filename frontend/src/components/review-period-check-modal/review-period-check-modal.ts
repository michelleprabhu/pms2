import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-review-period-check-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './review-period-check-modal.html',
  styleUrls: ['./review-period-check-modal.css']
})
export class ReviewPeriodCheckModalComponent {
  @Input() reviewPeriod: { name: string; endDate: string } | null = null;
  @Output() bypassConfirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  onBypass() {
    this.bypassConfirmed.emit();
  }

  onCancel() {
    this.cancelled.emit();
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  }
}

