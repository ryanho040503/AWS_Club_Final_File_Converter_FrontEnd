import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component } from '@angular/core';
import { MaterialModule } from '../../modules/material-ui.module';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { FileConverterService } from '../../services/file-converter-service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ConvertFile } from '../../interfaces/convert-file';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-conversion-form',
  standalone: true,
  imports: [CommonModule, MaterialModule, FormsModule],
  templateUrl: './conversion-form.html',
  styleUrl: './conversion-form.css',
})
export class ConversionForm {
  conversionData: ConvertFile | null = null;
  conversionHistory: ConvertFile[] = [];

  MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

  selectedFile: File | null = null;
  selectedFormat = '';
  isLoading = false;
  downloadUrl: string | null = null;
  uploadedFileKey: string | null = null;
  errorMessage = '';

  readonly supportedFormats = ['PDF', 'DOCX', 'JPG', 'PNG'];
  readonly supportedTargets: Record<string, string[]> = {
    PDF: ['PNG', 'JPG'],
    DOCX: ['PDF'],
    JPG: ['PNG', 'PDF'],
    PNG: ['JPG', 'PDF'],
  };

  constructor(
    private fileConvertedService: FileConverterService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
  ){}

  get selectedFileExtension(): string {
    if (!this.selectedFile) {
      return '';
    }

    const parts = this.selectedFile.name.split('.');
    return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : '';
  }

  get availableOutputFormats(): string[] {
    return this.supportedTargets[this.selectedFileExtension] || [];
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      const candidateFile = input.files[0];
      const extension = this.getFileExtension(candidateFile.name).toUpperCase();

      if (!this.supportedFormats.includes(extension)) {
        this.selectedFile = null;
        this.selectedFormat = '';
        this.downloadUrl = null;
        this.uploadedFileKey = null;
        this.errorMessage = 'This app currently supports PDF, DOCX, JPG, and PNG files only.';
        this.snackBar.open(this.errorMessage, 'Close', { duration: 3500 });
        return;
      }

      if (candidateFile.size > this.MAX_FILE_SIZE) {
        this.selectedFile = null;
        this.selectedFormat = '';
        this.downloadUrl = null;
        this.uploadedFileKey = null;
        this.errorMessage = 'File must be 50MB or smaller';
        this.snackBar.open(this.errorMessage, 'Close', { duration: 3500});
        return;
      }

      this.selectedFile = candidateFile;
      this.selectedFormat = '';
      this.downloadUrl = null;
      this.uploadedFileKey = null;
      this.errorMessage = '';
    }
  }

  async convertFile(): Promise<void> {
    if (!this.selectedFile || !this.selectedFormat) {
      this.snackBar.open('Please select a file and output format.', 'Close', {
        duration: 3000,
      });
      return;
    }

    this.isLoading = true;
    this.downloadUrl = null;
    this.errorMessage = '';

    this.conversionData = {
      fileName: this.selectedFile.name,
      targetFormat: this.selectedFormat,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };

    try {
      const uploadResponse = await firstValueFrom(
        this.fileConvertedService.requestUploadUrl(
          this.selectedFile.name,
          this.selectedFile.type || 'application/octet-stream',
        ),
      );

      await this.fileConvertedService.uploadFileToS3(
        uploadResponse.uploadUrl,
        this.selectedFile,
      );

      this.uploadedFileKey = uploadResponse.key;
      const fileContents = await this.readFileAsBase64(this.selectedFile);

      this.fileConvertedService
      .convertFile(this.selectedFile.name, fileContents, this.selectedFormat)
      .subscribe({
        next: (response: Blob) => {
          this.conversionData!.status = 'Success';
          this.conversionHistory = [{ ...this.conversionData! }, ...this.conversionHistory].slice(0, 5);

          if (this.downloadUrl) {
            window.URL.revokeObjectURL(this.downloadUrl);
          }

          this.downloadUrl = window.URL.createObjectURL(response);
          this.cdr.detectChanges();

          this.snackBar.open('File converted successfully.', 'Close', {
            duration: 3000
          });

          this.isLoading = false;
          this.downloadFile();
        },

        error: async (error: HttpErrorResponse) => {
          console.error('Conversion failed: ', error);

          this.conversionData!.status = 'Failed';
          this.conversionHistory = [{ ...this.conversionData! }, ...this.conversionHistory].slice(0, 5);
          this.errorMessage = await this.getReadableErrorMessage(error);

          this.snackBar.open(this.errorMessage, 'Close', {
            duration: 3000
          });

          this.isLoading = false;
        }
      });
    } catch (error) {
      this.errorMessage = this.getUnexpectedErrorMessage(error);
      this.snackBar.open(this.errorMessage, 'Close', { duration: 3000 });
      this.isLoading = false;
    }
  }

  getBaseFileName(): string {
    return this.selectedFile
      ? this.removeFileExtension(this.selectedFile.name)
      : 'converted-file';
  }

  downloadFile(): void {
    if (!this.downloadUrl) {
      return;
    }

    const extension = this.selectedFormat.toLowerCase();
    const a = document.createElement('a');
    a.href = this.downloadUrl;
    a.download = `${this.getBaseFileName()}.${extension}`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  private getFileExtension(fileName: string): string {
    return fileName.split('.').pop() || '';
  }

  private readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        const result = reader.result;

        if (typeof result !== 'string') {
          reject(new Error('Unexpected file reader result.'));
          return;
        }

        resolve(result.split(',')[1] || '');
      };

      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  private async getReadableErrorMessage(error: HttpErrorResponse): Promise<string> {
    if (error.status === 0) {
      return 'The backend API is not reachable. Start the BackEnd server on port 3000 and try again.';
    }

    if (typeof error.error?.message === 'string' && error.error.message.trim()) {
      return error.error.message;
    }

    if (error.error instanceof Blob) {
      try {
        const errorText = await error.error.text();
        const parsedError = JSON.parse(errorText) as { message?: string };

        if (typeof parsedError.message === 'string' && parsedError.message.trim()) {
          return parsedError.message;
        }
      } catch (parseError) {
        console.error('Unable to parse backend error response.', parseError);
      }
    }

    return error.message || 'File conversion failed.';
  }

  private getUnexpectedErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }

    return 'Unable to upload or read the selected file.';
  }

  private removeFileExtension(fileName: string): string {
    const lastDotIndex = fileName.lastIndexOf('.');
    return lastDotIndex === -1 ? fileName : fileName.substring(0, lastDotIndex);
  }
}
