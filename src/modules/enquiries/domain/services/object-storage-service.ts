export interface UploadUrlResult {
  uploadUrl: string;
  storageReference: string;
}

export interface DownloadUrlResult {
  downloadUrl: string;
}

export interface IObjectStorageService {
  generateUploadUrl(
    organizationId: string,
    enquiryId: string,
    fileName: string,
    mimeType: string,
    expiresInSeconds?: number,
  ): Promise<UploadUrlResult>;

  generateDownloadUrl(
    storageReference: string,
    expiresInSeconds?: number,
  ): Promise<DownloadUrlResult>;

  deleteObject(storageReference: string): Promise<boolean>;
}
