import {
  IObjectStorageService,
  UploadUrlResult,
  DownloadUrlResult,
} from '../../domain/services/object-storage-service';

export class SimulatedObjectStorageService implements IObjectStorageService {
  private readonly objects: Set<string> = new Set();

  async generateUploadUrl(
    organizationId: string,
    enquiryId: string,
    fileName: string,
    mimeType: string,
    expiresInSeconds = 3600,
  ): Promise<UploadUrlResult> {
    const timestamp = Date.now();
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageReference = `organizations/${organizationId}/enquiries/${enquiryId}/${timestamp}_${sanitizedName}`;

    this.objects.add(storageReference);

    const uploadUrl = `https://storage.automora.local/upload?ref=${encodeURIComponent(
      storageReference,
    )}&mime=${encodeURIComponent(mimeType)}&exp=${timestamp + expiresInSeconds * 1000}`;

    return {
      uploadUrl,
      storageReference,
    };
  }

  async generateDownloadUrl(
    storageReference: string,
    expiresInSeconds = 3600,
  ): Promise<DownloadUrlResult> {
    const expiresAt = Date.now() + expiresInSeconds * 1000;
    const downloadUrl = `https://storage.automora.local/download?ref=${encodeURIComponent(
      storageReference,
    )}&exp=${expiresAt}`;

    return { downloadUrl };
  }

  async deleteObject(storageReference: string): Promise<boolean> {
    return this.objects.delete(storageReference);
  }
}
