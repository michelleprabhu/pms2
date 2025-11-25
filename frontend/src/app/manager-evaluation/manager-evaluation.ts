import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { EvaluationService } from '../../services/evaluation.service';
import { HttpClient, HttpHeaders } from '@angular/common/http';

interface Evaluation {
  id: number;
  score_card_id: number;
  status: string;
  employee_overall_score: number | null;
  manager_overall_score: number | null;
  hr_overall_score: number | null;
  created_at: string;
  updated_at: string;
  employee_name?: string;
  employee_id?: string;
}

@Component({
  selector: 'app-manager-evaluation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './manager-evaluation.html',
  styleUrls: ['./manager-evaluation.css']
})
export class ManagerEvaluationComponent implements OnInit {
  isSidebarCollapsed = false;
  isLoading = false;
  evaluations: Evaluation[] = [];
  periodId: number | null = null;
  private apiUrl = 'http://localhost:5003/api';

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private evaluationService: EvaluationService,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.periodId = params['periodId'] ? +params['periodId'] : null;
      this.loadEvaluations();
    });
  }

  loadEvaluations() {
    this.isLoading = true;
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    // Fetch team score cards to get employee info and filter by period
    const periodParam = this.periodId ? `?review_period_id=${this.periodId}` : '';
    this.http.get<any>(`${this.apiUrl}/score-cards/manager/my-team${periodParam}`, { headers }).subscribe({
      next: (response: any) => {
        const scoreCards = response.score_cards || [];
        const scoreCardIds = scoreCards.map((sc: any) => sc.id);
        
        // Now fetch evaluations for these score cards
        this.evaluationService.getManagerEvaluations().subscribe({
          next: (evaluations: any[]) => {
            // Filter evaluations by period (matching score_card_ids) and add employee info
            const filteredEvaluations: Evaluation[] = [];
            
            evaluations.forEach((evaluationItem: any) => {
              if (scoreCardIds.includes(evaluationItem.score_card_id)) {
                const scoreCard = scoreCards.find((sc: any) => sc.id === evaluationItem.score_card_id);
                filteredEvaluations.push({
                  ...evaluationItem,
                  employee_name: scoreCard?.employee?.full_name || 'Unknown',
                  employee_id: scoreCard?.employee?.employee_id || ''
                });
              }
            });
            
            this.evaluations = filteredEvaluations;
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

  navigateBackToPeriods() {
    this.router.navigate(['/manager-evaluation-periods']);
  }

  viewEvaluationDetails(evaluationId: number) {
    this.router.navigate(['/manager-evaluation-details'], { queryParams: { id: evaluationId } });
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'Self Evaluation':
        return 'status-evaluation-started';
      case 'Pending Manager Evaluation':
        return 'status-pending-manager';
      case 'Pending HR Review':
        return 'status-pending-hr';
      case 'Completed':
        return 'status-evaluation-complete';
      default:
        return '';
    }
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

