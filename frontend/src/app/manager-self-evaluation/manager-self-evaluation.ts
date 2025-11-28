import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { EvaluationService } from '../../services/evaluation.service';

interface ReviewPeriod {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  progress: number;
  scoreCardId: number;
}

@Component({
  selector: 'app-manager-self-evaluation',
  imports: [CommonModule],
  templateUrl: './manager-self-evaluation.html',
  styleUrl: './manager-self-evaluation.css',
})
export class ManagerSelfEvaluationComponent implements OnInit {
  isSidebarCollapsed = false;
  employeeName = '';
  isLoading = false;
  private apiUrl = 'http://localhost:5003/api';

  activeReviewPeriods: ReviewPeriod[] = [];
  completedReviewPeriods: ReviewPeriod[] = [];

  constructor(
    private router: Router,
    private http: HttpClient,
    private evaluationService: EvaluationService
  ) {}

  ngOnInit() {
    this.loadEmployeeName();
    this.loadScoreCards();
  }

  loadEmployeeName() {
    const token = localStorage.getItem('token');
    if (!token) {
      this.employeeName = 'Manager';
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/current-user`, { headers }).subscribe({
      next: (user: any) => {
        if (user.employee && user.employee.full_name) {
          this.employeeName = user.employee.full_name;
        } else if (user.username) {
          this.employeeName = user.username;
        } else if (user.email) {
          this.employeeName = user.email.split('@')[0];
        } else {
          this.employeeName = 'Manager';
        }
      },
      error: (err) => {
        console.error('Failed to load user data:', err);
        this.employeeName = 'Manager';
      }
    });
  }

  loadScoreCards() {
    this.isLoading = true;
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    // Get current user's employee_id to find their own score cards
    this.http.get<any>(`${this.apiUrl}/current-user/employee`, { headers }).subscribe({
      next: (employee: any) => {
        // Fetch score cards for this employee
        this.http.get<any>(`${this.apiUrl}/score-cards/employee/my-score-cards`, { headers }).subscribe({
          next: (response: any) => {
            const scoreCards = response.score_cards || [];
            
            // Fetch evaluations to get progress
            this.evaluationService.getMyEvaluations().subscribe({
              next: (evaluations: any[]) => {
                const evaluationMap = new Map<number, any>();
                evaluations.forEach((evalItem: any) => {
                  evaluationMap.set(evalItem.score_card_id, evalItem);
                });

                const active: ReviewPeriod[] = [];
                const completed: ReviewPeriod[] = [];

                scoreCards.forEach((sc: any) => {
                  if (sc.review_period) {
                    const evaluation = evaluationMap.get(sc.id);
                    const progress = this.calculateProgress(evaluation);
                    
                    const reviewPeriod: ReviewPeriod = {
                      id: sc.review_period.id,
                      name: sc.review_period.period_name,
                      startDate: this.formatDate(sc.review_period.start_date),
                      endDate: this.formatDate(sc.review_period.end_date),
                      status: sc.review_period.status === 'Open' ? 'Active' : 'Completed',
                      progress: progress,
                      scoreCardId: sc.id
                    };

                    if (sc.review_period.status === 'Open') {
                      active.push(reviewPeriod);
                    } else {
                      completed.push(reviewPeriod);
                    }
                  }
                });

                this.activeReviewPeriods = active;
                this.completedReviewPeriods = completed;
                this.isLoading = false;
              },
              error: (err) => {
                console.error('Failed to load evaluations:', err);
                this.isLoading = false;
              }
            });
          },
          error: (err) => {
            console.error('Failed to load score cards:', err);
            this.isLoading = false;
          }
        });
      },
      error: (err) => {
        console.error('Failed to load employee data:', err);
        this.isLoading = false;
      }
    });
  }

  calculateProgress(evaluation: any): number {
    if (evaluation) {
      const status = evaluation.status;
      if (status === 'Completed') return 100;
      if (status === 'Pending HR Review') return 90;
      if (status === 'Pending Manager Evaluation') return 70;
      if (status === 'Self Evaluation') return 60;
    }
    return 0;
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

  viewSelfEvaluationDetails(period: ReviewPeriod) {
    this.router.navigate(['/manager-self-evaluation-details'], { queryParams: { id: period.scoreCardId } });
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}






