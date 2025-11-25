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
  selector: 'app-manager-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './manager-evaluation-details.html',
  styleUrls: ['./manager-evaluation-details.css']
})
export class ManagerEvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  evaluationId: number = 0;
  isLoading = false;

  employeeInfo = {
    name: '',
    reviewPeriod: '',
    status: '',
    createdOn: ''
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
    this.employeeInfo.status = data.evaluation.status;
    this.employeeInfo.createdOn = data.evaluation.created_at;
    // Note: Employee name and review period might need to be fetched from score card details or added to evaluation response

    // Map Goals
    this.goals = data.goals.map((g: any) => ({
      id: g.goal_id,
      ratingId: g.id,
      name: g.goal_name,
      weight: g.weight,
      employeeComments: g.employee_comments || '',
      employeeRating: g.employee_rating,
      managerComments: g.manager_comments || '',
      managerRating: g.manager_rating,
      hrComments: g.hr_comments || '',
      hrRating: g.hr_rating
    }));

    // Map Competencies
    this.competencies = data.competencies.map((c: any) => ({
      id: c.competency_id,
      ratingId: c.id,
      name: c.competency_name,
      description: '',
      minProficiency: '',
      maxProficiency: '',
      employeeComments: c.employee_comments || '',
      employeeRating: c.employee_rating,
      managerComments: c.manager_comments || '',
      managerRating: c.manager_rating,
      hrComments: c.hr_comments || '',
      hrRating: c.hr_rating
    }));

    // Map Values
    this.values = data.values.map((v: any) => ({
      id: v.value_id,
      ratingId: v.id,
      name: v.value_name,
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

  setActiveTab(tab: string) {
    this.activeTab = tab;
  }

  calculateAverageRating(items: (Competency | Value)[]): string {
    const ratings = items.filter(item => item.managerRating !== null).map(item => item.managerRating!);
    if (ratings.length === 0) return 'N/A';
    const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
    return average.toFixed(2);
  }

  getTotalWeight(): number {
    return this.goals.reduce((sum, goal) => sum + goal.weight, 0);
  }

  getWeightedAverageRating(): string {
    const weightedSum = this.goals
      .filter(goal => goal.managerRating !== null)
      .reduce((sum, goal) => sum + (goal.managerRating! * goal.weight), 0);

    const totalWeight = this.goals
      .filter(goal => goal.managerRating !== null)
      .reduce((sum, goal) => sum + goal.weight, 0);

    if (totalWeight === 0) return 'N/A';
    return (weightedSum / totalWeight).toFixed(2);
  }

  navigateToDashboard() {
    this.router.navigate(['/manager-dashboard']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/manager-score-cards']);
  }

  navigateToEvaluation() {
    this.router.navigate(['/manager-evaluation']);
  }

  async saveEvaluation() {
    if (!this.evaluationId) return;

    try {
      // Save Goals
      for (const goal of this.goals) {
        if (goal.managerRating !== null || goal.managerComments) {
          await this.evaluationService.rateGoal(this.evaluationId, goal.id, {
            rating: goal.managerRating || undefined,
            comments: goal.managerComments
          }).toPromise();
        }
      }

      // Save Competencies
      for (const comp of this.competencies) {
        if (comp.managerRating !== null || comp.managerComments) {
          await this.evaluationService.rateCompetency(this.evaluationId, comp.id, {
            rating: comp.managerRating || undefined,
            comments: comp.managerComments
          }).toPromise();
        }
      }

      // Save Values
      for (const val of this.values) {
        if (val.managerRating !== null || val.managerComments) {
          await this.evaluationService.rateValue(this.evaluationId, val.id, {
            rating: val.managerRating || undefined,
            comments: val.managerComments
          }).toPromise();
        }
      }

      // Submit
      await this.evaluationService.submitEvaluation(this.evaluationId).toPromise();

      alert('Manager evaluation saved and submitted successfully!');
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

