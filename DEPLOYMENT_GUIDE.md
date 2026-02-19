# Deployment & Setup Guide

## Step 0: Setup Supabase (Required!)
Before deploying, you must set up your Supabase project.

### 🛑 IMPORTANT: Bucket vs. Table
*   **Storage Bucket** (📁): Used for **files** (images, videos). **You need this for the photos.**
*   **Database Table** (ea): Used for **data** (text, numbers). You don't strictly need this right now.

### 1. Create Storage Bucket (For Photos)
**Go to the "Storage" icon (looks like a folder 📁) on the left sidebar.**
This is where the actual image files will live.
1.  Go to your **Supabase Dashboard** > **Storage**.
2.  Click **"New Bucket"**.
3.  Name it: `photobooth-images` (Must match exactly).
4.  Toggle **"Public bucket"** to ON.
5.  Click **Save**.
6.  **Important**: By default, uploads might be blocked. Go to the new bucket's **Configuration** (gear icon) -> **Policies**.
    - If there are no policies, click "New Policy" -> "For full customization".
    - Name: "Allow Public Uploads".
    - Allowed operations: SELECT, INSERT, UPDATE.
    - Target roles: `anon` (or public).
    - Click **Review** and **Save**.

### 2. (Optional) Create Database Table
If you want to track uploads in a database table (the code is currently ready for it but commented out), run this SQL.
1.  Go to **Supabase Dashboard** > **SQL Editor**.
2.  Click **"New Query"**.
3.  Paste and run this:
    ```sql
    create table photos (
      id uuid default gen_random_uuid() primary key,
      created_at timestamp with time zone default timezone('utc'::text, now()) not null,
      image_url text
    );
    
    -- Enable Row Level Security
    alter table photos enable row level security;

    -- Create Policy to allow anyone to insert
    create policy "Enable insert for everyone" on photos for insert with check (true);
    
    -- Create Policy to allow anyone to view
    create policy "Enable read access for all users" on photos for select using (true);
    ```

## Step 1: Prepare Your Files
1.  Locate your project folder: `c:\Users\User\Downloads\cefi53website`.
2.  Ensure all your files are there (`index.html`, `selection.html`, `live.html`, `preview.html`, `style.css`, `script.js`) and images.

## Step 2: Deploy to Netlify
1.  Go to [app.netlify.com/drop](https://app.netlify.com/drop).
2.  Drag and drop your `cefi53website` **folder** onto the page.
3.  Netlify will upload your files.

## Step 3: Configure Supabase CORS (Critical!)
For instructions on allowing your new Netlify URL to access Supabase, see the "Project Settings > API" section in Supabase.
1.  Go to **Authentication** > **URL Configuration** (or Project Settings > API).
2.  Add your Netlify URL to **Site URL** and **Redirect URLs**.
