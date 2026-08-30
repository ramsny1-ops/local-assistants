export interface StudioResource {
  id: string;
  type: string;
  title: string;
  body: string;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface StudioProfile {
  name: string;
  role: string;
  githubUrl: string;
  imageData: string;
}
