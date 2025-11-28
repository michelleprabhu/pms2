import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { EvaluationService } from '../../services/evaluation.service';

interface Evaluation {
  id: number;
  score_card_id: number;
  status: string;
  employee_overall_score: number | null;
  manager_overall_score: number | null;
  hr_overall_score: number | null;
  final_score: number | null;
  created_at: string;
  updated_at: string;
  employee?: {
    id: number;
    employee_id: string;
    full_name: string;
    email: string;
    role?: string;
  };
}

@Component({
  selector: 'app-evaluation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './evaluation.html',
  styleUrls: ['./evaluation.css']
})
export class EvaluationComponent implements OnInit {
  isSidebarCollapsed = false;
  isLoading = false;
  evaluations: Evaluation[] = [];
  periodId: number | null = null;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private evaluationService: EvaluationService
  ) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.periodId = params['periodId'] ? +params['periodId'] : null;
      this.loadEvaluations();
    });
  }

  loadEvaluations() {
    this.isLoading = true;
    this.evaluationService.getAllEvaluations(this.periodId || undefined).subscribe({
      next: (data: any[]) => {
        this.evaluations = data;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load evaluations:', err);
        this.isLoading = false;
      }
    });
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  navigateToDashboard() {
    this.router.navigate(['/hr-dashboard']);
  }

  navigateToReviewPeriods() {
    this.router.navigate(['/review-period']);
  }

  navigateToPlanning() {
    this.router.navigate(['/planning']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/score-cards']);
  }

  navigateToEvaluation() {
    this.router.navigate(['/evaluation-periods']);
  }

  navigateBackToPeriods() {
    this.router.navigate(['/evaluation-periods']);
  }

  viewEvaluationDetails(evaluationId: number) {
    const queryParams: any = { id: evaluationId };
    if (this.periodId) {
      queryParams.periodId = this.periodId;
    }
    this.router.navigate(['/evaluation-details'], { queryParams });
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

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

