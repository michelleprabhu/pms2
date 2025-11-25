import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { EvaluationService } from '../../services/evaluation.service';

interface Goal {
  id: number;
  ratingId?: number;
  name: string;
  weight: number;
  employeeComments: string;
  employeeRating: number | null;
  managerComments: string;
  managerRating: number | null;
  hrComments: string;
  hrRating: number | null;
}

interface Competency {
  id: number;
  ratingId?: number;
  name: string;
  description: string;
  minProficiency: string;
  maxProficiency: string;
  employeeComments: string;
  employeeRating: number | null;
  managerComments: string;
  managerRating: number | null;
  hrComments: string;
  hrRating: number | null;
}

interface Value {
  id: number;
  ratingId?: number;
  name: string;
  employeeComments: string;
  employeeRating: number | null;
  managerComments: string;
  managerRating: number | null;
  hrComments: string;
  hrRating: number | null;
}

@Component({
  selector: 'app-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './evaluation-details.html',
  styleUrls: ['./evaluation-details.css']
})
export class EvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  evaluationId: number = 0;
  periodId: number | null = null;
  isLoading = false;

  employeeInfo = {
    name: 'Loading...',
    reviewPeriod: 'Loading...',
    status: 'Loading...'
  };

  goals: Goal[] = [];
  competencies: Competency[] = [];
  values: Value[] = [];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private evaluationService: EvaluationService
  ) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.evaluationId = +params['id'];
      }
      if (params['periodId']) {
        this.periodId = +params['periodId'];
      }
      if (this.evaluationId) {
        this.loadEvaluationData();
      }
    });
  }

  loadEvaluationData() {
    this.isLoading = true;
    this.evaluationService.getEvaluation(this.evaluationId).subscribe({
      next: (data: any) => {
        this.mapData(data);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load evaluation data:', err);
        this.isLoading = false;
      }
    });
  }

  mapData(data: any) {
    // Update employee info from API response
    if (data.employee) {
      this.employeeInfo.name = data.employee.full_name || 'Unknown';
    }
    if (data.review_period) {
      this.employeeInfo.reviewPeriod = data.review_period.period_name || 'Unknown Period';
    }
    this.employeeInfo.status = data.evaluation.status || 'Unknown';

    // Map Goals
    this.goals = (data.goals || []).map((g: any) => ({
      id: g.goal_id,
      ratingId: g.id,
      name: g.goal_name || 'Unknown Goal',
      weight: g.weight || 0,
      employeeComments: g.employee_comments || '',
      employeeRating: g.employee_rating,
      managerComments: g.manager_comments || '',
      managerRating: g.manager_rating,
      hrComments: g.hr_comments || '',
      hrRating: g.hr_rating
    }));

    // Map Competencies
    this.competencies = (data.competencies || []).map((c: any) => ({
      id: c.competency_id,
      ratingId: c.id,
      name: c.competency_name || 'Unknown Competency',
      description: c.description || '',
      minProficiency: c.min_proficiency_level || '',
      maxProficiency: c.max_proficiency_level || '',
      employeeComments: c.employee_comments || '',
      employeeRating: c.employee_rating,
      managerComments: c.manager_comments || '',
      managerRating: c.manager_rating,
      hrComments: c.hr_comments || '',
      hrRating: c.hr_rating
    }));

    // Map Values
    this.values = (data.values || []).map((v: any) => ({
      id: v.value_id,
      ratingId: v.id,
      name: v.value_name || 'Unknown Value',
      employeeComments: v.employee_comments || '',
      employeeRating: v.employee_rating,
      managerComments: v.manager_comments || '',
      managerRating: v.manager_rating,
      hrComments: v.hr_comments || '',
      hrRating: v.hr_rating
    }));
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
    if (this.periodId) {
      this.router.navigate(['/evaluation'], { queryParams: { periodId: this.periodId } });
    } else {
      this.router.navigate(['/evaluation-periods']);
    }
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
  }

  calculateAverageRating(items: (Goal | Competency | Value)[]): string {
    const ratings = items.filter(item => item.hrRating !== null).map(item => item.hrRating!);
    if (ratings.length === 0) return 'N/A';
    const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
    return average.toFixed(2);
  }

  getTotalWeight(): number {
    return this.goals.reduce((sum, goal) => sum + goal.weight, 0);
  }

  getWeightedAverageRating(): string {
    const weightedSum = this.goals
      .filter(goal => goal.hrRating !== null)
      .reduce((sum, goal) => sum + (goal.hrRating! * goal.weight), 0);

    const totalWeight = this.goals
      .filter(goal => goal.hrRating !== null)
      .reduce((sum, goal) => sum + goal.weight, 0);

    if (totalWeight === 0) return 'N/A';
    return (weightedSum / totalWeight).toFixed(2);
  }

  async saveEvaluation() {
    if (!this.evaluationId) return;

    try {
      // Save Goals
      for (const goal of this.goals) {
        if (goal.hrRating !== null || goal.hrComments) {
          await this.evaluationService.rateGoal(this.evaluationId, goal.id, {
            rating: goal.hrRating || undefined,
            comments: goal.hrComments
          }).toPromise();
        }
      }

      // Save Competencies
      for (const comp of this.competencies) {
        if (comp.hrRating !== null || comp.hrComments) {
          await this.evaluationService.rateCompetency(this.evaluationId, comp.id, {
            rating: comp.hrRating || undefined,
            comments: comp.hrComments
          }).toPromise();
        }
      }

      // Save Values
      for (const val of this.values) {
        if (val.hrRating !== null || val.hrComments) {
          await this.evaluationService.rateValue(this.evaluationId, val.id, {
            rating: val.hrRating || undefined,
            comments: val.hrComments
          }).toPromise();
        }
      }

      // Submit
      await this.evaluationService.submitEvaluation(this.evaluationId).toPromise();

      alert('HR evaluation saved and submitted successfully!');
      this.loadEvaluationData(); // Refresh data
    } catch (err) {
      console.error('Error saving evaluation:', err);
      alert('Failed to save evaluation');
    }
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

