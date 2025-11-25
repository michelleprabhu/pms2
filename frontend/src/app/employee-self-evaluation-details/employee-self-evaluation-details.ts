import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { EvaluationService } from '../../services/evaluation.service';

interface Goal {
  id: number; // This is goal_id
  ratingId?: number; // This is the rating record id
  name: string;
  type: string;
  weight: number;
  employeeComments: string;
  employeeRating: number | null;
}

interface Competency {
  id: number; // This is competency_id
  ratingId?: number;
  name: string;
  description: string;
  minProficiency: string;
  maxProficiency: string;
  employeeComments: string;
  employeeRating: number | null;
}

interface Value {
  id: number; // This is value_id
  ratingId?: number;
  name: string;
  employeeComments: string;
  employeeRating: number | null;
}

@Component({
  selector: 'app-employee-self-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './employee-self-evaluation-details.html',
  styleUrls: ['./employee-self-evaluation-details.css']
})
export class EmployeeSelfEvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  employeeName = '';
  scoreCardId: number = 0;
  evaluationId: number = 0;
  isLoading = false;

  reviewPeriodInfo = {
    name: '',
    startDate: '',
    endDate: '',
    status: ''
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
        this.scoreCardId = +params['id'];
        this.initializeEvaluation();
      }
    });
  }

  initializeEvaluation() {
    this.isLoading = true;
    this.evaluationService.initializeEvaluation(this.scoreCardId).subscribe({
      next: (response: any) => {
        this.evaluationId = response.id;
        this.loadEvaluationData();
      },
      error: (err) => {
        console.error('Failed to initialize evaluation:', err);
        this.isLoading = false;
        alert('Error initializing evaluation');
      }
    });
  }

  loadEvaluationData() {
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
    this.reviewPeriodInfo.status = data.evaluation.status;

    // Map Goals
    this.goals = data.goals.map((g: any) => ({
      id: g.goal_id,
      ratingId: g.id,
      name: g.goal_name,
      type: 'Goal', // Backend doesn't send type yet, defaulting
      weight: g.weight,
      employeeComments: g.employee_comments || '',
      employeeRating: g.employee_rating
    }));

    // Map Competencies
    this.competencies = data.competencies.map((c: any) => ({
      id: c.competency_id,
      ratingId: c.id,
      name: c.competency_name,
      description: '', // Backend rating doesn't include description, might need to fetch or include in to_dict
      minProficiency: '',
      maxProficiency: '',
      employeeComments: c.employee_comments || '',
      employeeRating: c.employee_rating
    }));

    // Map Values
    this.values = data.values.map((v: any) => ({
      id: v.value_id,
      ratingId: v.id,
      name: v.value_name,
      employeeComments: v.employee_comments || '',
      employeeRating: v.employee_rating
    }));
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
  }

  getGoalsByType(type: string): Goal[] {
    // Since we don't distinguish types yet, return all for now or filter if we add type
    return this.goals;
  }

  getWeightedAverageRating(): string {
    const weightedSum = this.goals
      .filter(goal => goal.employeeRating !== null)
      .reduce((sum, goal) => sum + (goal.employeeRating! * goal.weight), 0);

    const totalWeight = this.goals
      .filter(goal => goal.employeeRating !== null)
      .reduce((sum, goal) => sum + goal.weight, 0);

    if (totalWeight === 0) return 'N/A';
    return (weightedSum / totalWeight).toFixed(2);
  }

  calculateAverageRating(items: (Competency | Value)[]): string {
    const ratedItems = items.filter(item => item.employeeRating !== null);
    if (ratedItems.length === 0) return 'N/A';
    const totalRating = ratedItems.reduce((sum, item) => sum + item.employeeRating!, 0);
    return (totalRating / ratedItems.length).toFixed(2);
  }

  async saveSelfEvaluation() {
    if (!this.evaluationId) return;

    try {
      // Save Goals
      for (const goal of this.goals) {
        if (goal.employeeRating !== null || goal.employeeComments) {
          await this.evaluationService.rateGoal(this.evaluationId, goal.id, {
            rating: goal.employeeRating || undefined,
            comments: goal.employeeComments
          }).toPromise();
        }
      }

      // Save Competencies
      for (const comp of this.competencies) {
        if (comp.employeeRating !== null || comp.employeeComments) {
          await this.evaluationService.rateCompetency(this.evaluationId, comp.id, {
            rating: comp.employeeRating || undefined,
            comments: comp.employeeComments
          }).toPromise();
        }
      }

      // Save Values
      for (const val of this.values) {
        if (val.employeeRating !== null || val.employeeComments) {
          await this.evaluationService.rateValue(this.evaluationId, val.id, {
            rating: val.employeeRating || undefined,
            comments: val.employeeComments
          }).toPromise();
        }
      }

      // Submit
      await this.evaluationService.submitEvaluation(this.evaluationId).toPromise();

      alert('Self evaluation saved and submitted successfully!');
      this.loadEvaluationData(); // Refresh data
    } catch (err) {
      console.error('Error saving evaluation:', err);
      alert('Failed to save evaluation');
    }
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

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

