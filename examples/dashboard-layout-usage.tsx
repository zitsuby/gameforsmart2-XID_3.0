// ============================================
// CONTOH PENGGUNAAN DASHBOARD LAYOUT
// ============================================

// ============================================
// 1. HALAMAN DASHBOARD
// File: app/dashboard/page.tsx
// ============================================

import DashboardLayout from "@/components/dashboard-layout";

export default function DashboardPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Dashboard</h1>
          <p className="text-gray-600">Selamat datang di dashboard Anda!</p>
        </div>

        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg p-6 text-white">
            <h3 className="text-lg font-semibold mb-2">Total Quiz</h3>
            <p className="text-4xl font-bold">24</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg p-6 text-white">
            <h3 className="text-lg font-semibold mb-2">Friends</h3>
            <p className="text-4xl font-bold">156</p>
          </div>
          <div className="bg-gradient-to-br from-pink-500 to-pink-600 rounded-lg p-6 text-white">
            <h3 className="text-lg font-semibold mb-2">Groups</h3>
            <p className="text-4xl font-bold">8</p>
          </div>
        </div>

        {/* Recent Activities */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h2 className="text-xl font-bold mb-4">Recent Activities</h2>
          {/* Your activity list here */}
        </div>
      </div>
    </DashboardLayout>
  );
}

// ============================================
// 2. HALAMAN FRIENDS
// File: app/dashboard/friends/page.tsx
// ============================================

import DashboardLayout from "@/components/dashboard-layout";

export default function FriendsPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Friends & Connections
          </h1>
          <p className="text-gray-600">
            Manage your social connections and find new friends
          </p>
        </div>

        {/* Stats */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <div className="flex gap-6 text-center">
            <div>
              <p className="text-3xl font-bold text-blue-600">125</p>
              <p className="text-gray-600">Following</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-purple-600">89</p>
              <p className="text-gray-600">Followers</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-pink-600">45</p>
              <p className="text-gray-600">Friends</p>
            </div>
          </div>
        </div>

        {/* Friends List */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h2 className="text-xl font-bold mb-4">Your Friends</h2>
          {/* Friends list component here */}
        </div>
      </div>
    </DashboardLayout>
  );
}

// ============================================
// 3. HALAMAN GROUPS
// File: app/groups/page.tsx
// ============================================

import DashboardLayout from "@/components/dashboard-layout";

export default function GroupsPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header with Create Button */}
        <div className="bg-white rounded-lg p-6 shadow-sm flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              My Groups
            </h1>
            <p className="text-gray-600">
              Manage your study groups and collaborations
            </p>
          </div>
          <button className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all">
            Create Group
          </button>
        </div>

        {/* Groups Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Group Card Example */}
          <div className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600" />
              <div>
                <h3 className="font-bold">Study Group A</h3>
                <p className="text-sm text-gray-600">24 members</p>
              </div>
            </div>
            <p className="text-gray-600 text-sm">
              A group for studying mathematics and physics
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

// ============================================
// 4. HALAMAN HISTORY
// File: app/dashboard/history/page.tsx
// ============================================

import DashboardLayout from "@/components/dashboard-layout";

export default function HistoryPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Quiz History
          </h1>
          <p className="text-gray-600">
            View your past quiz attempts and results
          </p>
        </div>

        {/* History Table/List */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Quiz Name
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Score
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {/* Your history data rows */}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}

// ============================================
// 5. HALAMAN EVALUATION
// File: app/dashboard/evaluation/page.tsx
// ============================================

import DashboardLayout from "@/components/dashboard-layout";

export default function EvaluationPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Evaluation</h1>
          <p className="text-gray-600">
            Analyze your performance and progress
          </p>
        </div>

        {/* Charts and Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg p-6 shadow-sm">
            <h3 className="text-lg font-bold mb-4">Performance Chart</h3>
            {/* Your chart component here */}
          </div>
          <div className="bg-white rounded-lg p-6 shadow-sm">
            <h3 className="text-lg font-bold mb-4">Statistics</h3>
            {/* Your stats component here */}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

// ============================================
// 6. HALAMAN PROFILE
// File: app/dashboard/profile/page.tsx
// ============================================

import DashboardLayout from "@/components/dashboard-layout";

export default function ProfilePage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Profile Header */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <div className="flex items-center gap-6">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-purple-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">irfanzid</h1>
              <p className="text-gray-600">bawobewe@gmail.com</p>
            </div>
          </div>
        </div>

        {/* Profile Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg p-6 shadow-sm text-center">
            <p className="text-4xl font-bold text-blue-600">48</p>
            <p className="text-gray-600">Quizzes Created</p>
          </div>
          <div className="bg-white rounded-lg p-6 shadow-sm text-center">
            <p className="text-4xl font-bold text-purple-600">156</p>
            <p className="text-gray-600">Friends</p>
          </div>
          <div className="bg-white rounded-lg p-6 shadow-sm text-center">
            <p className="text-4xl font-bold text-pink-600">89%</p>
            <p className="text-gray-600">Avg Score</p>
          </div>
        </div>

        {/* Profile Settings */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h2 className="text-xl font-bold mb-4">Profile Settings</h2>
          {/* Settings form here */}
        </div>
      </div>
    </DashboardLayout>
  );
}

// ============================================
// 7. HALAMAN REPORTS
// File: app/dashboard/reports/page.tsx
// ============================================

import DashboardLayout from "@/components/dashboard-layout";

export default function ReportsPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">My Reports</h1>
          <p className="text-gray-600">
            View detailed reports and analytics
          </p>
        </div>

        {/* Reports Content */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h2 className="text-xl font-bold mb-4">Recent Reports</h2>
          {/* Your reports list here */}
        </div>
      </div>
    </DashboardLayout>
  );
}

// ============================================
// CATATAN PENTING
// ============================================

/*
1. STRUKTUR UMUM:
   - Semua halaman menggunakan <DashboardLayout>
   - Konten wrap dalam <DashboardLayout>
   - Tidak perlu buat navbar/sidebar manual

2. STYLING KONSISTEN:
   - Gunakan bg-white untuk card
   - rounded-lg untuk border radius
   - p-6 untuk padding
   - shadow-sm untuk subtle shadow
   - space-y-6 untuk vertical spacing

3. RESPONSIVE:
   - Layout otomatis responsive
   - Sidebar jadi hamburger menu di mobile
   - Grid otomatis adjust columns

4. NAVIGATION:
   - Active page otomatis highlight
   - Link di sidebar otomatis detect current page
   - Mobile menu auto close setelah klik

5. USER INFO:
   - Profile info auto fetch dari database
   - Avatar dan username otomatis tampil
   - Logout button tersedia di dropdown (desktop) dan menu (mobile)

6. CUSTOMIZATION:
   - Bisa custom konten sesuai kebutuhan
   - Layout tetap konsisten
   - Update 1 komponen, semua halaman ikut update
*/


