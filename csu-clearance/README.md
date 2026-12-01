# CSU Student Clearance System

Caraga State University student clearance: activate with ID number, log in, see remaining clearances, unblock a blocked clearance by paying at the Registrar or by cleaning service, and view clearance and login history. Works on phones and computers.

## Run it
Needs Node.js 18 or newer. No packages to install.

    npm start

Open http://localhost:3000. On a phone connected to the same Wi-Fi, open `http://<your-computer-IP>:3000`.

## Where accounts are saved
- `data/students.json`: the official student list (ID number, name, course, clearance status per office). Edit this to add real students. Only listed IDs can activate.
- `data/accounts.json`: created when students activate. Passwords are stored as salted scrypt hashes, never as plain text.

## Put it on GitHub
1. Create a new repository on github.com (choose Private, because the app handles student data).
2. In this folder run:

        git init
        git add .
        git commit -m "CSU clearance system"
        git branch -M main
        git remote add origin https://github.com/<your-username>/<repo-name>.git
        git push -u origin main

   No command line? Open the repository on github.com, choose Add file, then Upload files, and drag in everything in this folder.

## Make it open on any phone
GitHub only stores the code. GitHub Pages cannot run `server.js`, so accounts cannot be saved there. To get a public link, connect the repository to a Node host such as Render, Railway or Fly.io. Start command: `node server.js`.

Notes:
- `data/accounts.json` is listed in `.gitignore` so password hashes are not pushed to GitHub. On a host, attach a persistent disk and keep the `data` folder on it, or accounts reset whenever the host restarts.
- The "Registrar confirms payment", "Log hours" and "Office approves" buttons are demo stand-ins for staff. Before real use, add a staff login and enforce those actions on the server, because right now a logged-in student's browser can send any clearance data for their own account.
- Sessions are kept in server memory, so everyone logs in again after a restart.
