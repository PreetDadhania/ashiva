# Ashiva: put it on the internet (GitHub + MongoDB Atlas + Render)

Total time: about 45 minutes the first time. You need an email address. Everything below can be done on the free plans.

One Render service runs both the website and the API, so there is one web address and login works on every phone and browser.

---

## PART A. Upload the project to GitHub

### A1. Get the folder ready
Your project folder should contain: `client`, `server`, `README.md`, `DEPLOY.md`, `.gitignore`.

Before uploading:
- **Delete** any folder named `node_modules` (inside `client` and inside `server`) and the folder `client/dist`. They are huge and not needed. Render rebuilds them.
- **Do not upload** any file named `.env` (it holds secret passwords). Files named `.env.example` are fine.

### A2. Make a GitHub account
1. Go to **github.com** and click **Sign up**. Use your email, make a password and a username.
2. Open the verification email GitHub sends and confirm your address.

### A3. Create an empty repository
1. Click the **+** at the top right > **New repository**.
2. **Repository name:** `ashiva`
3. Choose **Private** (only you can see the code).
4. Do **not** tick "Add a README", ".gitignore" or "license".
5. Click **Create repository**.

### A4. Upload the files (choose ONE way)

**Way 1: in the browser (nothing to install)**
1. On the new empty repository page, click the link **uploading an existing file**.
2. Open your project folder on your computer, select **everything inside it** (`client`, `server`, `README.md`, `DEPLOY.md`, `.gitignore`) and drag it onto the GitHub page. Wait until every file shows as uploaded.
3. If GitHub complains about too many files, upload `client` first, then press **Commit**, then use **Add file > Upload files** to add `server` and the other files.
4. At the bottom, type `First upload` in the commit box and click **Commit changes**.
5. Check: the repository page must show the folders `client` and `server`. You must **not** see `node_modules` or `.env`.

**Way 2: GitHub Desktop (easier for later updates)**
1. Install **GitHub Desktop** (desktop.github.com) and sign in with your GitHub account.
2. **File > Add local repository** > choose your project folder. If it says it is not a repository, click **create a repository** there.
3. Type `First upload` in the Summary box and click **Commit to main**.
4. Click **Publish repository**, keep **Keep this code private** ticked, and click **Publish**.
5. The `.gitignore` file makes sure `node_modules` and `.env` are skipped automatically.

### A5. Updating the app later
- **Browser:** open the repository, **Add file > Upload files**, drag the changed files into the same folders (same names replace the old ones), then **Commit changes**.
- **GitHub Desktop:** replace the files on your computer, write a short message, **Commit to main**, then **Push origin**.

Either way, Render notices and updates the website by itself in a few minutes.

---

## PART B. Create the database (MongoDB Atlas)

1. Go to **mongodb.com/atlas** > **Try Free** and sign up (Google sign-in works).
2. Create a project named `Ashiva`, then **Create** a deployment and choose the **Free** plan.
   - Provider: **AWS**. Region: choose one near India (**Mumbai** if it is shown).
   - Name the cluster `Ashiva` and click **Create**.
3. **Database user:** when it asks to create a user, type a username like `ashivauser` and click **Autogenerate Secure Password**. **Copy the password and save it somewhere safe.** If you make your own password, use only letters and numbers (symbols such as `@` or `#` break the connection string).
4. **Allow Render to connect:** in the left menu click **Network Access** > **Add IP Address** > **Allow Access From Anywhere** (`0.0.0.0/0`) > **Confirm**. Wait until it shows **Active**. (Render has no fixed address, so this is required. Your long database password is what keeps it safe.)
5. **Get the connection string:** left menu **Database** > **Connect** on your cluster > **Drivers**. Copy the string. It looks like:
   `mongodb+srv://ashivauser:<db_password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`
6. Edit it into your final **MONGO_URI**:
   - replace `<db_password>` with your real password (no `<` `>` signs)
   - add `ashiva` right before the `?`

   Final example:
   `mongodb+srv://ashivauser:MyPass123@cluster0.abcde.mongodb.net/ashiva?retryWrites=true&w=majority`

---

## PART C. Put it online (Render)

### C1. Sign up
Go to **render.com** > **Get Started** > **Sign up with GitHub** and allow access.

### C2. Create the web service
1. Click **New** (top right) > **Web Service**.
2. Connect GitHub if asked, allow Render to see your `ashiva` repository, select it and click **Connect**.
3. Fill the form:

| Field | What to enter |
| --- | --- |
| **Name** | `ashiva` (your address becomes `ashiva.onrender.com`; if the name is taken, use `ashiva-app` or similar) |
| **Region** | the closest to India that is listed (Singapore if shown) |
| **Branch** | `main` |
| **Root Directory** | leave empty |
| **Language** | `Node` |
| **Build Command** | `cd client && npm install && npm run build && cd ../server && npm install` |
| **Start Command** | `cd server && npm start` |
| **Instance Type** | `Free` (see the note at the end) |

### C3. Environment variables
Under **Environment Variables** click **Add Environment Variable** for each row:

| Name | Value |
| --- | --- |
| `MONGO_URI` | the final string from B6 |
| `JWT_SECRET` | a long random text, 40 or more letters and numbers, nobody else should know it. To make one: Windows PowerShell `-join ((48..57)+(97..122) \| Get-Random -Count 48 \| % {[char]$_})`  or Mac/Linux `openssl rand -hex 32` |
| `COOKIE_SECURE` | `true` |
| `NODE_VERSION` | `20` |
| `ALLOW_SIGNUP` | `true` |

Leave `CLIENT_ORIGIN` and `VITE_API_URL` out.

### C4. Health check and deploy
1. Open the **Advanced** section and set **Health Check Path** to `/api/health`.
2. Click **Create Web Service**.
3. Render shows the build **Logs**. It takes about 3 to 6 minutes. When you see `API running on port` and then **Your service is live**, it is ready.

### C5. First use
1. Open your address at the top of the page (for example `https://ashiva.onrender.com`). You should see the **Ashiva** login screen.
2. Tap **Create your account**: company name, your name, a username and a password. You are signed in straight away.
3. Each new company repeats this on its own and only ever sees its own data.

**If you already have data from the old single-login version:** before step 1, add three more variables: `ADMIN_USERNAME` and `ADMIN_PASSWORD` (your old login) and, if you like, `COMPANY_NAME`. Deploy, sign in once with the old login, then delete those three variables.

---

## PART D. After it is live

- **Close sign-ups:** when all your companies have created their accounts, change `ALLOW_SIGNUP` to `false` (Render > your service > **Environment**). Anyone with the link could otherwise create an account.
- **Your own address:** Render > your service > **Settings** > **Custom Domains** shows the record to add at the company where you bought the domain.
- **Forgot password** (no email is used): on your own computer, open a terminal in the `server` folder and run
  `MONGO_URI="your connection string" node scripts/reset-password.js <username> <new-password>`
  (on Windows PowerShell: `$env:MONGO_URI="your connection string"; node scripts/reset-password.js <username> <new-password>`)

## If something goes wrong

| What you see | What to do |
| --- | --- |
| Build failed | Open **Logs**, read the last red lines. Check the Build Command was copied exactly and `client` and `server` are folders at the top of the repository. |
| Logs say `Missing env vars` | `MONGO_URI` or `JWT_SECRET` is missing or has a spelling mistake in its name. |
| Logs say `Startup failed` / `authentication failed` | The password in `MONGO_URI` is wrong, or still has `<` `>`. |
| Logs say `Startup failed` / `timed out` or `ECONNREFUSED` | In Atlas Network Access, `0.0.0.0/0` is missing or not Active yet. |
| Site opens but sign-up or login says "Cannot reach the server" | Wait a minute and refresh. On the free plan the service may be waking up. |

## Free plan limits (checked December 2026)
- **Render free web service:** goes to sleep after 15 minutes without visitors, and the next visit takes about a minute to wake. A paid instance stays awake.
- **Atlas free cluster:** 0.5 GB of data, can be paused after 30 days with no connections, and regular automatic backups are not a normal free feature.
- Free is good for trying it out. Once real accounts and payments are in it, move to a paid database with backups and a paid always-on web service.
