import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Parameter untuk pagination dan filtering
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "100"); // Default 100 users for world map
    const bounds = searchParams.get("bounds"); // Format: "north,south,east,west"
    const zoom = parseInt(searchParams.get("zoom") || "2");
    const country = searchParams.get("country"); // Filter by country code
    const search = searchParams.get("search"); // Search term
    
    // Hitung offset untuk pagination
    const offset = (page - 1) * limit;
    
    // Mulai query dengan kondisi dasar
    let query = supabase
      .from("profiles")
      .select("id, username, fullname, avatar_url, country, address, latitude, longitude")
      .not("latitude", "is", null)
      .not("longitude", "is", null);
    
    // Filter by country if specified
    if (country && country !== "all") {
      query = query.eq("country", country);
    }
    
    // Filter by search term if specified
    if (search && search.trim()) {
      const searchTerm = search.trim();
      query = query.or(`username.ilike.%${searchTerm}%,fullname.ilike.%${searchTerm}%,address.ilike.%${searchTerm}%`);
    }
    
    // Jika ada bounds (viewport), filter berdasarkan area yang terlihat
    if (bounds) {
      const [north, south, east, west] = bounds.split(",").map(Number);
      query = query
        .gte("latitude", south)
        .lte("latitude", north)
        .gte("longitude", west)
        .lte("longitude", east);
    }
    
    // Untuk zoom level rendah, kurangi density dengan sampling untuk performa optimal
    if (zoom <= 3) {
      // Pada zoom sangat rendah (world view), hanya ambil sample kecil
      query = query.limit(Math.min(limit, 50));
    } else if (zoom <= 5) {
      // Zoom rendah, sample sedang
      query = query.limit(Math.min(limit, 100));
    } else if (zoom <= 8) {
      // Zoom menengah, lebih banyak data
      query = query.limit(Math.min(limit, 150));
    } else {
      // Zoom tinggi, tampilkan semua data dalam limit
      query = query.limit(limit);
    }
    
    // Tambahkan offset untuk pagination
    query = query.range(offset, offset + limit - 1);
    
    // Urutkan berdasarkan created_at terbaru untuk konsistensi
    query = query.order("created_at", { ascending: false });
    
    const { data: users, error } = await query;
    
    if (error) {
      console.error("Error fetching users with locations:", error);
      return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
    }
    
    // Hitung total untuk pagination info dengan filter yang sama
    let countQuery = supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .not("latitude", "is", null)
      .not("longitude", "is", null);
    
    // Apply same filters for accurate count
    if (country && country !== "all") {
      countQuery = countQuery.eq("country", country);
    }
    
    if (search && search.trim()) {
      const searchTerm = search.trim();
      countQuery = countQuery.or(`username.ilike.%${searchTerm}%,fullname.ilike.%${searchTerm}%,address.ilike.%${searchTerm}%`);
    }
    
    if (bounds) {
      const [north, south, east, west] = bounds.split(",").map(Number);
      countQuery = countQuery
        .gte("latitude", south)
        .lte("latitude", north)
        .gte("longitude", west)
        .lte("longitude", east);
    }
    
    const { count, error: countError } = await countQuery;
    
    if (countError) {
      console.error("Error counting users:", countError);
    }
    
    return NextResponse.json({ 
      users: users || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
        hasNext: page * limit < (count || 0),
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error("Error in users/locations API:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
} 