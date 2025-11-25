import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { EvaluationService } from '../../services/evaluation.service';

interface ScoreCard {
  id: number;
  employee_id: number;
  review_period_id: number;
  status: string;
  review_period?: {
    id: number;
    period_name: string;
    start_date: string;
    end_date: string;
    status: string;
  };
  evaluation?: {
    id: number;
    status: string;
    employee_overall_score: number | null;
  };
}

interface ReviewPeriodGroup {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  progress: number;
  scoreCardId: number;
}

@Component({
  selector: 'app-employee-self-evaluation',
  imports: [CommonModule],
  templateUrl: './employee-self-evaluation.html',
  styleUrl: './employee-self-evaluation.css',
})
export class EmployeeSelfEvaluationComponent implements OnInit {
  isSidebarCollapsed = false;
  employeeName = '';
  isLoading = false;
  private apiUrl = 'http://localhost:5003/api';

  activeReviewPeriods: ReviewPeriodGroup[] = [];
  completedReviewPeriods: ReviewPeriodGroup[] = [];

  constructor(
    private router: Router,
    private http: HttpClient,
    private evaluationService: EvaluationService
  ) { }

  ngOnInit() {
    this.loadScoreCards();
  }

  loadScoreCards() {
    this.isLoading = true;
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    // Fetch both score cards and evaluations
    this.http.get<any>(`${this.apiUrl}/score-cards/employee/my-score-cards`, { headers }).subscribe({
      next: (response: any) => {
        // Extract score_cards array from response
        const scoreCards = response.score_cards || [];
        
        // Fetch evaluations to get status for progress calculation
        this.evaluationService.getMyEvaluations().subscribe({
          next: (evaluations: any[]) => {
            // Create a map of score_card_id -> evaluation
            const evaluationMap = new Map<number, any>();
            evaluations.forEach((evaluationItem: any) => {
              evaluationMap.set(evaluationItem.score_card_id, evaluationItem);
            });
            
            // Group score cards by review periods
            const active: ReviewPeriodGroup[] = [];
            const completed: ReviewPeriodGroup[] = [];

            scoreCards.forEach((sc: any) => {
              if (sc.review_period) {
                const evaluation = evaluationMap.get(sc.id);
                const reviewPeriod: ReviewPeriodGroup = {
                  id: sc.review_period.id,
                  name: sc.review_period.period_name,
                  startDate: this.formatDate(sc.review_period.start_date),
                  endDate: this.formatDate(sc.review_period.end_date),
                  status: sc.review_period.status === 'Open' ? 'Active' : 'Completed',
                  progress: this.calculateProgress(evaluation),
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
            // Still show score cards even if evaluations fail
            this.processScoreCards(scoreCards, []);
            this.isLoading = false;
          }
        });
      },
      error: (err) => {
        console.error('Failed to load score cards:', err);
        this.isLoading = false;
      }
    });
  }

  processScoreCards(scoreCards: any[], evaluations: any[]) {
    const evaluationMap = new Map<number, any>();
    evaluations.forEach((evaluationItem: any) => {
      evaluationMap.set(evaluationItem.score_card_id, evaluationItem);
    });
    
    const active: ReviewPeriodGroup[] = [];
    const completed: ReviewPeriodGroup[] = [];

    scoreCards.forEach((sc: any) => {
      if (sc.review_period) {
        const evaluation = evaluationMap.get(sc.id);
        const reviewPeriod: ReviewPeriodGroup = {
          id: sc.review_period.id,
          name: sc.review_period.period_name,
          startDate: this.formatDate(sc.review_period.start_date),
          endDate: this.formatDate(sc.review_period.end_date),
          status: sc.review_period.status === 'Open' ? 'Active' : 'Completed',
          progress: this.calculateProgress(evaluation),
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
  }

  calculateProgress(evaluation: any): number {
    // Calculate progress based on evaluation status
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
    this.router.navigate(['/employee-dashboard']);
  }

  navigateToSelfEvaluation() {
    this.router.navigate(['/employee-self-evaluation']);
  }

  navigateToMyScoreCard() {
    this.router.navigate(['/employee-score-cards']);
  }

  navigateToRatings() {
    this.router.navigate(['/employee-ratings']);
  }

  viewSelfEvaluationDetails(period: ReviewPeriodGroup) {
    this.router.navigate(['/employee-self-evaluation-details'], { queryParams: { id: period.scoreCardId } });
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

