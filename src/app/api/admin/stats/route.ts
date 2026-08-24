import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  forbiddenResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'

async function requireAdmin() {
  const auth = await getAuthenticatedUser()
  if (!auth) return { error: unauthorizedResponse() }
  if (!auth.isAdmin) return { error: forbiddenResponse('Admin access required') }
  return { auth }
}

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAdmin()
    if (error) return error

    const admin = createAdminClient()
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

    const [users, posts, comments, openReports, totalReports, newUsers, suspended] =
      await Promise.all([
        admin.from('users').select('*', { count: 'exact', head: true }),
        admin.from('posts').select('*', { count: 'exact', head: true }),
        admin.from('post_comments').select('*', { count: 'exact', head: true }),
        admin
          .from('reports')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'open'),
        admin.from('reports').select('*', { count: 'exact', head: true }),
        admin
          .from('users')
          .select('*', { count: 'exact', head: true })
          .gte('created_at', since),
        admin
          .from('users')
          .select('*', { count: 'exact', head: true })
          .eq('is_suspended', true),
      ])

    return NextResponse.json({
      success: true,
      data: {
        stats: {
          totalUsers: users.count || 0,
          totalPosts: posts.count || 0,
          totalComments: comments.count || 0,
          openReports: openReports.count || 0,
          totalReports: totalReports.count || 0,
          newUsersThisWeek: newUsers.count || 0,
          suspendedUsers: suspended.count || 0,
        },
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}
