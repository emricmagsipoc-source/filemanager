# DocuCore

DocuCore is a React file manager with an Express API, MongoDB Atlas for account and file metadata, and MongoDB GridFS for uploaded file contents.

## Run locally

1. Install the client and API dependencies:

   ```bash
   cd client && npm install
   cd ../functions && npm install
   ```

2. Create `functions/.env` with the server settings:

   ```env
   MONGODB_URI=mongodb+srv://<database-user>:<password>@<cluster-host>/
   MONGODB_DATABASE=docucore
   JWT_SECRET=<random-secret-at-least-32-characters>
   CLIENT_URL=http://localhost:3000
   ```

3. Start the API and client in separate terminals:

   ```bash
   npm run start:api
   npm start
   ```

   The React dev server proxies `/api` requests to the API on port 4000.

Set `ADMIN_EMAILS` in `functions/.env` to the email address that should receive Admin access before registering that account. The API stores password hashes in MongoDB and issues signed access tokens; keep `MONGODB_URI` and `JWT_SECRET` on the server only.

Forgot-password recovery for MongoDB accounts needs an email provider. Until one is configured, an administrator can set a replacement password from the Admin Portal. Existing accounts and file contents are not imported automatically; users must create MongoDB accounts and upload their files again.

For production hosting, deploy the Express API to a Node.js host, set the same server environment variables there, and set `REACT_APP_API_URL` to the API origin when building the client.
