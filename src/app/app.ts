import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MaterialModule } from './modules/material-ui.module';
import { Header } from './shared/header/header';
import { Footer } from './shared/footer/footer';
import { ConversionForm } from './components/conversion-form/conversion-form';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, MaterialModule, Header, Footer, ConversionForm],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {}
