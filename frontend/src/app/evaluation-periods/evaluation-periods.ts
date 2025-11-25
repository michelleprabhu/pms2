import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { PermissionService } from '../../services/permission.service';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { EvaluationService } from '../../services/evaluation.service';

interface ReviewPeriod {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  employeeCount: number;
  evaluationsCompleted?: number;
  evaluationsPending?: number;
}

@Component({
  selector: 'app-evaluation-periods',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './evaluation-periods.html',
  styleUrls: ['./evaluation-periods.css']
})
export class EvaluationPeriodsComponent implements OnInit {
  isSidebarCollapsed = false;
  isLoading = false;
  private apiUrl = 'http://localhost:5003/api';

  activeReviewPeriods: ReviewPeriod[] = [];
  completedReviewPeriods: ReviewPeriod[] = [];

  constructor(
    private router: Router,
    public permissionService: PermissionService,
    private http: HttpClient,
    private evaluationService: EvaluationService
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

    // Fetch all review periods
    this.http.get<any[]>(`${this.apiUrl}/review-periods`, { headers }).subscribe({
      next: (periods) => {
        const active: ReviewPeriod[] = [];
        const completed: ReviewPeriod[] = [];

        // Process each period and fetch evaluation counts
        const periodPromises = periods.map((period: any) => {
          return this.evaluationService.getAllEvaluations(period.id).toPromise().then((evaluations: any) => {
            const completedCount = evaluations.filter((e: any) => e.status === 'Completed').length;
            const pendingCount = evaluations.length - completedCount;

            const reviewPeriod: ReviewPeriod = {
              id: period.id,
              name: period.period_name,
              startDate: this.formatDate(period.start_date),
              endDate: this.formatDate(period.end_date),
              status: period.status,
              employeeCount: evaluations.length,
              evaluationsCompleted: completedCount,
              evaluationsPending: pendingCount
            };

            if (period.status === 'Open') {
              active.push(reviewPeriod);
            } else {
              completed.push(reviewPeriod);
            }
          }).catch((err) => {
            console.error(`Failed to load evaluations for period ${period.id}:`, err);
            // Still add period without evaluation counts
            const reviewPeriod: ReviewPeriod = {
              id: period.id,
              name: period.period_name,
              startDate: this.formatDate(period.start_date),
              endDate: this.formatDate(period.end_date),
              status: period.status,
              employeeCount: 0,
              evaluationsCompleted: 0,
              evaluationsPending: 0
            };

            if (period.status === 'Open') {
              active.push(reviewPeriod);
            } else {
              completed.push(reviewPeriod);
            }
          });
        });

        Promise.all(periodPromises).then(() => {
          this.activeReviewPeriods = active;
          this.completedReviewPeriods = completed;
          this.isLoading = false;
        });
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
    this.router.navigate(['/hr-dashboard']);
  }

  navigateToPlanning() {
    this.router.navigate(['/planning']);
  }

  navigateToReviewPeriods() {
    this.router.navigate(['/review-period']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/score-cards']);
  }

  navigateToEvaluation() {
    this.router.navigate(['/evaluation-periods']);
  }

  navigateToReports() {
    this.router.navigate(['/hr-reports']);
  }

  navigateToManagement() {
    this.router.navigate(['/hr-management']);
  }

  navigateToGoalsLibrary() {
    this.router.navigate(['/goals-library']);
  }

  viewPeriodEvaluations(periodId: number) {
    this.router.navigate(['/evaluation'], { queryParams: { periodId: periodId } });
  }

  viewEmployees(periodId: number) {
    this.router.navigate(['/evaluation'], { queryParams: { periodId: periodId } });
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

