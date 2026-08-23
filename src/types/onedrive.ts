export interface DriveItem {
  id: string
  name: string
  size: number
  lastModifiedDateTime: string
  webUrl?: string
  file?: {
    mimeType: string
    hashes?: {
      sha1Hash?: string
      quickXorHash?: string
    }
  }
  folder?: {
    childCount: number
  }
  parentReference?: {
    driveId?: string
    id?: string
    path?: string
  }
  '@microsoft.graph.downloadUrl'?: string
}

export interface DriveItemListResponse {
  value: DriveItem[]
  '@odata.nextLink'?: string
}
