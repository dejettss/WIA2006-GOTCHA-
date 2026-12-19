// Generated from the final ERD by WP8/source/build_types.py. Do not edit by hand.

/** Every account. One member can report both lost and found items. */
export interface User {
  user_id: number
  full_name: string
  email: string
  password_hash: string
  faculty_dept: string
  user_role: 'MEMBER' | 'STAFF'
  contact_pref: 'IN_APP' | 'EMAIL'
  notify_matches: boolean
  notify_claims: boolean
  notify_messages: boolean
  created_at: string
}

/** List of item types for the report form and filter. */
export interface Category {
  category_id: number
  category_name: string
  description: string
}

/** Places on the campus map, including collection counters. */
export interface CampusLocation {
  location_id: number
  location_name: string
  zone: string
  latitude: number | null
  longitude: number | null
  is_collection_point: boolean
}

/** Every lost or found report. report_type separates the two. */
export interface ItemReport {
  report_id: number
  reference_no: string
  user_id: number
  category_id: number
  location_id: number
  report_type: 'LOST' | 'FOUND'
  item_name: string
  description: string
  private_detail: string | null
  safekeeping_info: string | null
  location_detail: string | null
  incident_at: string
  report_status: 'OPEN' | 'CLAIMED' | 'RETURNED' | 'REMOVED'
  created_at: string
  updated_at: string
}

/** Photos of a report. One report can have several. */
export interface ItemPhoto {
  photo_id: number
  report_id: number
  file_path: string
  uploaded_at: string
}

/** Staff record of a found item handed in at a counter. */
export interface ItemCustody {
  custody_id: number
  report_id: number
  location_id: number
  received_by: number
  storage_place: string
  received_at: string
}

/** A possible pair of one lost and one found report. */
export interface ItemMatch {
  match_id: number
  lost_report_id: number
  found_report_id: number
  match_score: number
  match_reason: string
  match_status: 'SUGGESTED' | 'CLAIMED' | 'DISMISSED'
  generated_at: string
}

/** A member's request to get a found item back. */
export interface Claim {
  claim_id: number
  reference_no: string
  found_report_id: number
  lost_report_id: number | null
  claimant_id: number
  hidden_detail: string
  last_seen_detail: string
  is_declared: boolean
  claim_status: 'UNDER_REVIEW' | 'MORE_PROOF' | 'APPROVED' | 'REJECTED' | 'DISPUTED'
  submitted_at: string
}

/** Optional photo or receipt that supports a claim. */
export interface ClaimEvidence {
  evidence_id: number
  claim_id: number
  file_path: string
  uploaded_at: string
}

/** One decision by staff. A claim can be reviewed again. */
export interface ClaimReview {
  review_id: number
  claim_id: number
  staff_id: number
  decision: 'APPROVED' | 'MORE_PROOF' | 'REJECTED' | 'DISPUTED'
  internal_notes: string | null
  reviewed_at: string
}

/** Created when a claim is approved, closed when the item is returned. */
export interface Collection {
  collection_id: number
  claim_id: number
  handled_by: number | null
  collection_code: string
  issued_at: string
  returned_at: string | null
}

/** A chat about one item, with the finder or with staff. */
export interface Conversation {
  conversation_id: number
  report_id: number
  started_by: number
  recipient_id: number
  created_at: string
}

/** One message inside a chat. */
export interface Message {
  message_id: number
  conversation_id: number
  sender_id: number
  body: string
  is_read: boolean
  sent_at: string
}

/** Alert about a match, a claim or a message. */
export interface Notification {
  notification_id: number
  user_id: number
  match_id: number | null
  claim_id: number | null
  conversation_id: number | null
  notif_type: 'MATCH' | 'CLAIM' | 'MESSAGE'
  title: string
  body: string
  is_read: boolean
  created_at: string
}

/** A user's report that a listing looks wrong. */
export interface ListingFlag {
  flag_id: number
  report_id: number
  flagged_by: number
  reason: string
  flag_status: 'OPEN' | 'RESOLVED'
  created_at: string
}

export interface Tables {
  USER: User
  CATEGORY: Category
  CAMPUS_LOCATION: CampusLocation
  ITEM_REPORT: ItemReport
  ITEM_PHOTO: ItemPhoto
  ITEM_CUSTODY: ItemCustody
  ITEM_MATCH: ItemMatch
  CLAIM: Claim
  CLAIM_EVIDENCE: ClaimEvidence
  CLAIM_REVIEW: ClaimReview
  COLLECTION: Collection
  CONVERSATION: Conversation
  MESSAGE: Message
  NOTIFICATION: Notification
  LISTING_FLAG: ListingFlag
}
