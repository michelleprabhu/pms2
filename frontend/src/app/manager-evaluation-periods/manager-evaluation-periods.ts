import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';

interface ReviewPeriod {
  id: number;
  period_name: string;
  start_date: string;
  end_date: string;
  status: string;
  period_type?: string;
}

@Component({
  selector: 'app-manager-evaluation-periods',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './manager-evaluation-periods.html',
  styleUrls: ['./manager-evaluation-periods.css']
})
export class ManagerEvaluationPeriodsComponent implements OnInit {
  isSidebarCollapsed = false;
  isLoading = false;
  activeReviewPeriods: ReviewPeriod[] = [];
  completedReviewPeriods: ReviewPeriod[] = [];
  private apiUrl = 'http://localhost:5003/api';

  constructor(
    private router: Router,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.loadReviewPeriods();
  }

  loadReviewPeriods() {
    this.isLoading = true;
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get<any[]>(`${this.apiUrl}/review-periods`, { headers }).subscribe({
      next: (periods) => {
        this.activeReviewPeriods = periods.filter(p => p.status === 'Open');
        this.completedReviewPeriods = periods.filter(p => p.status === 'Closed');
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load review periods:', err);
        this.isLoading = false;
      }
    });
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  navigateToDashboard() {
    this.router.navigate(['/manager-dashboard']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/manager-score-cards']);
  }

  navigateToEvaluation() {
    this.router.navigate(['/manager-evaluation-periods']);
  }

  viewPeriodEvaluations(periodId: number) {
    this.router.navigate(['/manager-evaluation'], { queryParams: { periodId: periodId } });
  }

  navigateToSelfEvaluation() {
    this.router.navigate(['/manager-self-evaluation']);
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}
