import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format score dengan koma untuk ribuan dan singkatan "rb" untuk ribuan
 * @param score - Score yang akan diformat
 * @param useAbbreviation - Apakah menggunakan singkatan "rb" untuk ribuan (default: true)
 * @returns String score yang sudah diformat
 *
 * Contoh:
 * - formatScore(20) → "20"
 * - formatScore(1000) → "1rb"
 * - formatScore(1000, false) → "1,000"
 * - formatScore(5000) → "5rb"
 * - formatScore(5000, false) → "5,000"
 * - formatScore(15000) → "15rb"
 * - formatScore(1500) → "1,500" (karena tidak bulat ribuan)
 */
export function formatScore(
  score: number,
  useAbbreviation: boolean = true
): string {
  if (score < 1000) {
    return score.toString();
  }

  // Jika menggunakan singkatan dan score adalah kelipatan 1000
  if (useAbbreviation && score >= 1000 && score % 1000 === 0) {
    return `${score / 1000}rb`;
  }

  // Jika tidak menggunakan singkatan atau bukan kelipatan 1000, gunakan format dengan koma
  return score.toLocaleString("id-ID");
}

/**
 * Format waktu menjadi "berapa waktu yang lalu" 
 * @param date - Date object atau string tanggal
 * @param style - Style format: 'short' | 'long' | 'relative' (default: 'short')
 * @returns String waktu relatif dengan format yang lebih user-friendly
 *
 * Contoh dengan style 'short' (default):
 * - formatTimeAgo(new Date()) → "Just now"
 * - formatTimeAgo(date5MinutesAgo) → "5m ago"
 * - formatTimeAgo(date2HoursAgo) → "2h ago"
 * - formatTimeAgo(date3DaysAgo) → "3d ago"
 * - formatTimeAgo(date2WeeksAgo) → "2w ago"
 * 
 * Contoh dengan style 'long':
 * - formatTimeAgo(date, 'long') → "5 minutes ago"
 * - formatTimeAgo(date, 'long') → "2 hours ago"
 * 
 * Contoh dengan style 'relative':
 * - formatTimeAgo(date, 'relative') → "Active 5m ago"
 * - formatTimeAgo(date, 'relative') → "Last seen 2h ago"
 */
export function formatTimeAgo(date: Date | string | null | undefined, style: 'short' | 'long' | 'relative' = 'short'): string {
  // Handle null or undefined
  if (!date) {
    return style === 'relative' ? "Never active" : "Never";
  }

  const now = new Date();
  const targetDate = typeof date === "string" ? new Date(date) : date;
  
  // Check if date is invalid
  if (!targetDate || isNaN(targetDate.getTime())) {
    return style === 'relative' ? "Never active" : "Never";
  }

  const diffInSeconds = Math.floor(
    (now.getTime() - targetDate.getTime()) / 1000
  );

  // Just now (less than 1 minute)
  if (diffInSeconds < 60) {
    return style === 'relative' ? "Online now" : "Just now";
  }

  // Minutes ago
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    if (style === 'short') return `${diffInMinutes}m ago`;
    if (style === 'relative') return `Active ${diffInMinutes}m ago`;
    return `${diffInMinutes} minute${diffInMinutes === 1 ? '' : 's'} ago`;
  }

  // Hours ago
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    if (style === 'short') return `${diffInHours}h ago`;
    if (style === 'relative') return `Active ${diffInHours}h ago`;
    return `${diffInHours} hour${diffInHours === 1 ? '' : 's'} ago`;
  }

  // Days ago
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) {
    if (style === 'short') return "Yesterday";
    if (style === 'relative') return "Last seen yesterday";
    return "Yesterday";
  }
  if (diffInDays < 7) {
    if (style === 'short') return `${diffInDays}d ago`;
    if (style === 'relative') return `Last seen ${diffInDays}d ago`;
    return `${diffInDays} days ago`;
  }

  // Weeks ago
  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks === 1) {
    if (style === 'short') return "Last week";
    if (style === 'relative') return "Last seen last week";
    return "Last week";
  }
  if (diffInWeeks < 4) {
    if (style === 'short') return `${diffInWeeks}w ago`;
    if (style === 'relative') return `Last seen ${diffInWeeks}w ago`;
    return `${diffInWeeks} weeks ago`;
  }

  // Months ago
  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths === 1) {
    if (style === 'short') return "Last month";
    if (style === 'relative') return "Last seen last month";
    return "Last month";
  }
  if (diffInMonths < 12) {
    if (style === 'short') return `${diffInMonths}mo ago`;
    if (style === 'relative') return `Last seen ${diffInMonths}mo ago`;
    return `${diffInMonths} months ago`;
  }

  // Years ago
  const diffInYears = Math.floor(diffInDays / 365);
  if (diffInYears === 1) {
    if (style === 'short') return "Last year";
    if (style === 'relative') return "Last seen last year";
    return "Last year";
  }
  if (style === 'short') return `${diffInYears}y ago`;
  if (style === 'relative') return `Last seen ${diffInYears}y ago`;
  return `${diffInYears} years ago`;
}

/**
 * Format date menjadi "DD MMM YYYY" (misalnya: "01 Oct 2025")
 * @param date - Date object atau string tanggal
 * @returns String tanggal yang sudah diformat
 *
 * Contoh:
 * - formatDate(new Date(2025, 9, 1)) → "01 Oct 2025"
 * - formatDate("2025-10-01") → "01 Oct 2025"
 */
export function formatDate(date: Date | string | null | undefined): string {
  // Handle null or undefined
  if (!date) {
    return "No date";
  }

  const targetDate = typeof date === "string" ? new Date(date) : date;
  
  // Check if date is invalid
  if (!targetDate || isNaN(targetDate.getTime())) {
    return "Invalid date";
  }
  
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];
  
  const day = targetDate.getDate().toString().padStart(2, '0');
  const month = months[targetDate.getMonth()];
  const year = targetDate.getFullYear();
  
  return `${day} ${month} ${year}`;
}