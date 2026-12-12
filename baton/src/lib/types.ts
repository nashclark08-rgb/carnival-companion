export type Club = {
  id: string;
  slug: string;
  name: string;
  short_name: string | null;
  timezone: string;
  athlete_login_min_age: number;
  photo_policy: string | null;
  logo_url: string | null;
  brand_primary: string;
  brand_accent: string;
};

export type Athlete = {
  id: string;
  club_id: string;
  family_id: string | null;
  first_name: string;
  last_name: string;
  birth_year: number;
  gender: "F" | "M" | "X";
  age_group: string | null;
  registration_number: string | null;
  usual_events: string[];
};

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type MyState = {
  user_id: string;
  role: "admin" | "parent" | "athlete" | null;
  admin_role: "owner" | "admin" | null;
  family_id: string | null;
  family_name: string | null;
  athlete_id: string | null;
  season_id: string | null;
  approval: ApprovalStatus | null;
};

export const GENDER_LABEL: Record<Athlete["gender"], string> = {
  F: "Girl",
  M: "Boy",
  X: "Other",
};

export const COMMON_EVENTS = [
  "60m", "70m", "100m", "200m", "400m", "800m", "1500m", "3000m",
  "60m hurdles", "80m hurdles", "90m hurdles", "100m hurdles", "200m hurdles",
  "1100m walk", "1500m walk",
  "Long jump", "Triple jump", "High jump",
  "Shot put", "Discus", "Javelin",
  "4x100m relay",
];
