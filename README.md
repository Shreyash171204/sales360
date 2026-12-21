# AI Sales360

Local web app for the AI Sales360 CRM: multi-tenant workspaces, B2B pipeline, IT staffing, commercial records, and an assistant that answers from data the signed-in role can see.

## Run

```bash
cd ai-sales360
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The first sign-in creates `data/sales360.db` and loads the Northstar Systems demo.

Super Admin sign-in: `info@sassinnovations.com` / `Sass@2021`. Other seeded users use `Sales360!`.

| Person | Role | Email |
| --- | --- | --- |
| Priya Shah | Super Admin | info@sassinnovations.com |
| Rohan Iyer | Admin | rohan.iyer@northstar.example |
| Arun Mehta | Manager | arun.mehta@northstar.example |
| Leah Okonkwo | Sales Executive | leah.okonkwo@northstar.example |
| Maya Chen | Support | maya.chen@northstar.example |
| Nora Khan | Viewer | nora.khan@northstar.example |
| Sam Patel | Viewer | sam.patel@northstar.example |

Delete `data/sales360.db` and restart to rebuild the demo. There is no model or payment provider in this build. Invitation and password-reset email is sent when `SMTP_HOST` and `SMTP_FROM` are set. Until then, the invitation link and reset code are shown in the app.
