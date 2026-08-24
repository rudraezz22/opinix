export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
}

export interface CreateDilemmaInput {
  question: string
  choices: string[]
  category?: string
  isAnonymous?: boolean
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}
