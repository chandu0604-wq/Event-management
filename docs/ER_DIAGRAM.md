# CAMPUSX — Database Entity-Relationship Diagram

Normalized PostgreSQL schema for **Sapthagiri NPS University — CAMPUSX**.

```mermaid
erDiagram
    COLLEGES ||--o{ DEPARTMENTS : "has"
    COLLEGES ||--o{ USERS : "enrolls/employs"
    COLLEGES ||--o{ VENUES : "owns"
    COLLEGES ||--o{ EVENTS : "hosts"

    DEPARTMENTS ||--o{ USERS : "belongs to"
    DEPARTMENTS ||--o{ EVENTS : "organizes"
    DEPARTMENTS ||--o{ GALLERY_ITEMS : "tags"

    VENUES ||--o{ EVENTS : "schedules (no overlap)"

    USERS ||--o{ EVENTS : "organizes (organizer_id)"
    USERS ||--o{ REGISTRATIONS : "registers"
    EVENTS ||--o{ REGISTRATIONS : "receives"

    EVENTS ||--o{ TEAMS : "hosts"
    USERS ||--o{ TEAMS : "leads (leader_id)"
    TEAMS ||--o{ TEAM_MEMBERS : "includes"
    USERS ||--o{ TEAM_MEMBERS : "invited/joins"
    TEAMS ||--o{ REGISTRATIONS : "links"

    EVENTS ||--o| HACKATHONS : "extends"
    HACKATHONS ||--o{ PROBLEM_STATEMENTS : "defines"
    HACKATHONS ||--o{ HACKATHON_SUBMISSIONS : "receives"
    TEAMS ||--o{ HACKATHON_SUBMISSIONS : "submits"
    PROBLEM_STATEMENTS ||--o{ HACKATHON_SUBMISSIONS : "targets"
    HACKATHON_SUBMISSIONS ||--o{ HACKATHON_SCORES : "evaluated by"
    USERS ||--o{ HACKATHON_SCORES : "judges (judge_id)"

    EVENTS ||--o{ GALLERY_ITEMS : "captures"
    USERS ||--o{ GALLERY_ITEMS : "uploads"

    USERS ||--o{ CERTIFICATES : "earns"
    EVENTS ||--o{ CERTIFICATES : "issues"

    USERS ||--o{ NOTIFICATIONS : "receives"

    COLLEGES {
        int id PK
        string name UK
        string code UK
        string location
        datetime created_at
    }

    DEPARTMENTS {
        int id PK
        string name
        string code
        int college_id FK
        datetime created_at
    }

    USERS {
        int id PK
        string email UK
        string full_name
        string password_hash
        enum role "super_admin|college_admin|organizer|teacher|student"
        int college_id FK
        int dept_id FK
        string roll_no UK
        int year
        boolean is_active
        datetime created_at
    }

    VENUES {
        int id PK
        string name
        int capacity
        string location
        string amenities
        int college_id FK
        boolean is_active
        datetime created_at
    }

    EVENTS {
        int id PK
        string name
        text description
        enum type "hackathon|workshop|seminar|symposium|tech_talk|cultural"
        date event_date
        time start_time
        time end_time
        datetime registration_deadline
        int venue_id FK
        int capacity
        int dept_id FK
        int college_id FK
        int organizer_id FK
        string banner_url
        boolean is_published
        datetime created_at
    }

    HACKATHONS {
        int id PK
        int event_id FK_UK
        int min_team_size
        int max_team_size
        datetime submission_deadline
        text rules
    }

    PROBLEM_STATEMENTS {
        int id PK
        int hackathon_id FK
        string code
        string title
        text description
        string track
        string difficulty
    }

    TEAMS {
        int id PK
        string name
        int event_id FK
        int leader_id FK
        enum invite_status "open|locked|disbanded"
        datetime created_at
    }

    TEAM_MEMBERS {
        int id PK
        int team_id FK
        int user_id FK
        enum invite_status "pending|accepted|declined"
        int invited_by_id FK
        datetime created_at
        datetime responded_at
    }

    REGISTRATIONS {
        int id PK
        int user_id FK
        int event_id FK
        int team_id FK
        enum status "registered|attended|cancelled"
        datetime registered_at
        datetime attended_at
    }

    HACKATHON_SUBMISSIONS {
        int id PK
        int hackathon_id FK
        int team_id FK
        int problem_statement_id FK
        string title
        text description
        string github_url
        string presentation_url
        string demo_url
        datetime submitted_at
        datetime updated_at
    }

    HACKATHON_SCORES {
        int id PK
        int submission_id FK
        int judge_id FK
        float innovation_score
        float technical_score
        float impact_score
        float presentation_score
        float total_score
        text feedback
        datetime scored_at
    }

    GALLERY_ITEMS {
        int id PK
        string media_url
        string caption
        int event_id FK
        int dept_id FK
        int uploaded_by_id FK
        boolean admin_approved
        datetime created_at
    }

    CERTIFICATES {
        int id PK
        string certificate_uid UK
        int user_id FK
        int event_id FK
        string role_label
        datetime issued_at
    }

    NOTIFICATIONS {
        int id PK
        int user_id FK
        string title
        text message
        enum type "team_invite|schedule_change|submission|certificate|system"
        string link
        boolean is_read
        datetime created_at
    }
```

## Key Integrity & Business Rules

1. **Unique Constraints**:
   - `registrations(user_id, event_id)`: Prevents duplicate user registrations for the same event.
   - `team_members(team_id, user_id)`: Prevents duplicate invites/memberships in the same team.
   - `hackathon_scores(submission_id, judge_id)`: Ensures one evaluation per judge per submission.
   - `hackathon_submissions(hackathon_id, team_id)`: Ensures one active submission per team per hackathon (updatable before deadline).
   - `certificates(user_id, event_id)`: One verified certificate per participant per event, identified globally by `certificate_uid`.
2. **Venue Double-Booking Prevention**:
   - Enforced on event creation and update: for a given `venue_id` and `event_date`, no two events may have overlapping intervals `[start_time, end_time)`.
   - Additionally, `event.capacity <= venue.capacity` is validated.
3. **Registration Closing Soon Logic**:
   - Dynamic server-side window (`registration_deadline` between `now` and `now + 72 hours`), plus capacity utilization checks.
