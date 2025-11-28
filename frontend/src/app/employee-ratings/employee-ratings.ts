import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';

interface ReviewPeriod {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  myRating: number | null;
  managerRating: number | null;
  hrRating: number | null;
  overallRating: number;
}

@Component({
  selector: 'app-employee-ratings',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './employee-ratings.html',
  styleUrls: ['./employee-ratings.css']
})
export class EmployeeRatingsComponent implements OnInit {
  isSidebarCollapsed = false;
  employeeName = '';
  private apiUrl = 'http://localhost:5003/api';

  completedReviewPeriods: ReviewPeriod[] = [
    { id: 1, name: 'Q4 2024', startDate: 'Oct 1, 2024', endDate: 'Dec 31, 2024', myRating: 4.0, managerRating: 4.2, hrRating: 4.3, overallRating: 4.2 },
    { id: 2, name: 'Q3 2024', startDate: 'Jul 1, 2024', endDate: 'Sep 30, 2024', myRating: 4.5, managerRating: 4.5, hrRating: 4.6, overallRating: 4.5 },
    { id: 3, name: 'Q2 2024', startDate: 'Apr 1, 2024', endDate: 'Jun 30, 2024', myRating: 4.2, managerRating: 4.0, hrRating: 4.1, overallRating: 4.1 },
    { id: 4, name: 'Q1 2024', startDate: 'Jan 1, 2024', endDate: 'Mar 31, 2024', myRating: 4.3, managerRating: 4.4, hrRating: 4.2, overallRating: 4.3 },
    { id: 5, name: 'Annual 2023', startDate: 'Jan 1, 2023', endDate: 'Dec 31, 2023', myRating: 4.5, managerRating: 4.3, hrRating: 4.4, overallRating: 4.4 }
  ];

  constructor(
    private router: Router,
    private http: HttpClient
  ) {}

  ngOnInit() {
    this.loadEmployeeName();
  }

  loadEmployeeName() {
    const token = localStorage.getItem('token');
    if (!token) {
      this.employeeName = 'Employee';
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
          this.employeeName = 'Employee';
        }
      },
      error: (err) => {
        console.error('Failed to load user data:', err);
        this.employeeName = 'Employee';
      }
    });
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

  viewRatingDetails(reviewPeriodId: number) {
    this.router.navigate(['/employee-ratings-details'], { queryParams: { id: reviewPeriodId } });
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}
