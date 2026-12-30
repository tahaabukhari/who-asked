# Deploy to AWS Amplify

This uses the new Amplify (`aws amplifygen3`), not the older Amplify Hosting. The Basic plan is free.

## First time

1. Install a current [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), then sign in. Your browser opens for this.

   ```bash
   aws login
   aws amplifygen3 help
   ```

   If the second command is unknown, the CLI is too old.

2. In this folder, create the app and connect it to GitHub. If Amplify can't see the repository yet, the command prints how to give it access. Choose **Only select repositories** and pick this one.

   ```bash
   aws amplifygen3 create --git https://github.com/<owner>/who-asked
   ```

   This step has to be done with the CLI. A Git push or the console doesn't create a backend.

3. Make the first deployment. Amplify runs the migration, builds the site, and prints the URL.

   ```bash
   aws amplifygen3 deploy --env production
   ```

4. Check it. Both answers should say `"status":"ok"`.

   ```bash
   curl https://<your-url>/health
   curl "https://<your-url>/health?db=1"
   ```

   Then play one round with two other phones.

There are no secrets to set. Amplify gives every build the backend URL and the publishable key. That key is meant to be public.

## After that

Every push to `main` deploys to production. Every other branch gets a preview with its own database.

Never edit a migration that has already been deployed. Add a new file to `migrations/` instead.

## Two alerts

Create an SNS topic, confirm the email it sends you, then add both alarms.

```bash
aws sns create-topic --name who-asked-alerts
aws sns subscribe --topic-arn <topic-arn> --protocol email --notification-endpoint <your-email>
```

**The backend is failing:** any 5xx answer in each of 5 minutes in a row.

```bash
aws cloudwatch put-metric-alarm --alarm-name who-asked-backend-5xx \
  --namespace AWS/AmplifyGen3 --metric-name Backend5xxErrors \
  --dimensions Name=AppName,Value=who-asked Name=EnvironmentName,Value=production Name=Branch,Value=production \
  --statistic Sum --period 60 --evaluation-periods 5 --threshold 0 \
  --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching \
  --alarm-actions <topic-arn>
```

**The game has outgrown the plan:** requests held back by the limit of 500 a second.

```bash
aws cloudwatch put-metric-alarm --alarm-name who-asked-throttled \
  --namespace AWS/AmplifyGen3 --metric-name BackendThrottledCount \
  --dimensions Name=AppName,Value=who-asked Name=EnvironmentName,Value=production Name=Branch,Value=production \
  --statistic Sum --period 60 --evaluation-periods 1 --threshold 10 \
  --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching \
  --alarm-actions <topic-arn>
```

## When something is wrong

| What you see | What to do |
| --- | --- |
| The site opens but rooms don't, after a quiet week | The free plan pauses a backend after 7 unused days. Run `aws amplifygen3 backend resume --app who-asked`. |
| The first room of the day takes a few seconds | The backend sleeps after 5 idle minutes and is waking up. The app retries by itself. |
| The build fails | `aws amplifygen3 logs get --env production` |
| `checksum_mismatch` | A migration changed after it was deployed. Put it back and add a new one. |
