import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { MaterialModule } from '../../modules/material-ui.module';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule,MaterialModule],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  studentName = 'Ryan Ho';
}
