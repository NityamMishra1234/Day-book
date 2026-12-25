# Daybook for Android

Daybook 1.0.1 is a single-user, offline INR ledger. It combines one bank or digital wallet balance with one cash balance. Company and Personal are labels for reporting. Both books affect the same two balances.

## Updating from 1.0

Extract Daybook-1.0.1.zip, open Daybook-1.0.1.apk and select **Update**. Keep the existing installation and its app data. The distributed APK has version code 2 and the same package and signing certificate as 1.0.

The first build intercepted the offline startup document and returned HTTP 403. This build removes the request interceptor. It still blocks network loads. The dashboard and required assets are assembled locally. The Android activity checks for rendered content before sending lifecycle events. If loading fails, an in-app message and retry control identify the failing stage. Storage and ledger formats are unchanged.

## First use

1. Install the signed APK on Android 8 or newer with an up-to-date Android System WebView. Open Daybook and tap **Set your balances**. Enter your current bank balance and cash in hand. You can correct them later with the pencil on the dashboard.
2. Open **Settings → Preferred payment app** and pick PhonePe, Paytm, Google Pay or BHIM. You can also choose in the payment form.
3. For a delivery, tap **Pay**, enter the amount, then tap **Porter**. Check that **Company** and **Transport** are selected. You can change those labels. Daybook uses the latest saved choice for a matching name.
4. Tap **Open PhonePe** or the other chosen provider. Enter the recipient and amount in the payment app. Verify the recipient, amount and final status there. Return to Daybook and confirm the expense once. A pending draft has no effect on any total. If you leave the screen early, use the bell to reopen it. **Not paid** discards the draft.
5. Use **Pay → Already paid** to log an outside digital payment. **Cash** supports money in or out. Use **Settings → Move money** for an ATM withdrawal or cash deposit. The two balances change and net income stays the same.
6. Tap **Receive** for manual entries or paste a single completed INR credit message and review the suggested fields. A pasted message uses the current date and time until you change them.
7. Press and hold the launcher icon for Pay, Cash and Receive shortcuts on launchers that display app shortcuts.

Daybook opens the installed app's main screen. It cannot force payments made elsewhere to pass through Daybook, prefill the transfer, read the payment result or verify bank settlement. It never asks for a bank login, card details, OTP or UPI PIN. The displayed balance comes from your own entries, not a live bank balance. To bring earlier transactions into a new ledger, enter them before setting today's balances or correct the balances again afterwards.

## Optional incoming alerts

Under **Settings → Incoming alerts**, choose **Review first** or **Auto-add clear credits**, then allow notification access only if you are comfortable with Android's broad notification permission. It starts off. Turn capture off in Daybook and revoke the system permission to disconnect.

Daybook filters notification packages locally. It supports PhonePe, Paytm, Google Pay, BHIM, Google Messages, Samsung Messages, certain Android Messages builds and SMS Organizer. It looks for a single completed English INR credit. It ignores many requests, OTPs, debits and ambiguous amounts. It does not scan your SMS inbox. Recognition depends on the format and visible notification text. Some devices may restrict access for installed APKs. Use **Paste a credit message** or manual entry whenever necessary.

An encrypted queue holds extracted amounts, dates, sources, possible sender names and duplicate-check keys. The app applies queued credits when active or next opened. It does not store raw message bodies. Repeated keys are ignored. Similar bank credits on the same date and SMS sender labels outside the conservative pattern go to the bell for review. Review first leaves all credits pending. Alerts can be missing, inaccurate or spoofed. Verify every credit with your bank. A detected credit can be edited or deleted under Activity.

## Reports and backups

- Reports can be daily, Monday–Sunday weekly or calendar monthly. The date selector opens a specific period. Filter by Company or Personal and bank or cash. Tap a category for its transactions.
- Income minus expenses is net cash flow. Internal transfers are listed separately and excluded from that total. The monthly budget uses all expenses across both books.
- Activity supports search and date, book, category and payment filters. Export the selected entries as an A4 PDF or CSV. Both include actual amounts and notes even if amounts are hidden on the dashboard.
- App storage uses Android Keystore and AES-GCM. No internet, direct SMS or general file permissions are requested. Exports use the Android file picker. The selected file provider may sync files according to its own settings.
- Save a **Settings → Back up entries** JSON file before uninstalling, clearing app storage, changing phones or switching signing keys. Exports and backups are unencrypted. Keep them private. Restore validates a backup and asks before replacing the ledger. It does not merge. Notification permission and any unprocessed alert queue are device-specific.
- For very long histories, the ledger is limited to 16 MiB, 60,000 entries per list and safe integer totals. Back up regularly.

## Source layout

| Location | Purpose |
| --- | --- |
| app/src/main/java/dev/daybook/pocket/MainActivity.java | Android host, bundled UI, allowlisted payment launchers, OS file picker |
| CreditListener.java and CreditParser.java in that folder | Opt-in notification filter, credit detection and duplicate keys |
| Vault.java and ReportPdf.java in that folder | Encrypted atomic storage and Android PDF export |
| app/src/main/assets/book.js | Amounts in integer paise, dates, reporting, categories, validation and CSV |
| app/src/main/assets/app.js | Screens, form actions, entry history and alert review |
| app/src/main/assets/app.css and art.js | Local styling, original icons and landscape |
| tests | Standalone parser, ledger and screen-controller tests |

The installed build uses the Java host. The test double in tests/mock.js never goes into the APK. There is no backend, advertising or external runtime library. Inter is included under the SIL Open Font License in app/src/main/assets/Inter-LICENSE.txt.

## Build a personal copy

Open the project in Android Studio with the Android 35 SDK, JDK 17 and a Gradle 8.9 installation, or use the standalone Linux script below with JDK 17 or 21, Bash, zip and Android SDK Build Tools 35.0.0. A Gradle wrapper and signing secrets are excluded. The script creates a private PKCS12 file when the specified path is new. Keep it outside this project and retain it for your own updates.

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export DAYBOOK_KEYSTORE="$HOME/daybook-personal.p12"
read -r -s -p 'Signing password (at least 8 characters) ' DAYBOOK_PASSWORD
export DAYBOOK_PASSWORD
bash build-apk.sh
unset DAYBOOK_PASSWORD
```

The standalone build produces build/Daybook.apk. A build signed with a different key cannot update an existing installation in place. Back up your data before switching builds.

## Verification

With Node.js 22 or newer and a JDK, run the following from the project directory.

```bash
TZ=Asia/Kolkata node --test tests/*.test.cjs
mkdir -p build/parser
javac -encoding UTF-8 -d build/parser app/src/main/java/dev/daybook/pocket/CreditParser.java tests/CreditParserTest.java
java -cp build/parser CreditParserTest
```

To check a signed APK, run `bash tests/check-apk.sh /path/to/Daybook-1.0.1.apk`. This inspects the compiled code for the old interceptor, assembles the dashboard from the signed APK’s assets using the production Java method, checks script order and content policy, and runs the simulated phone tests against those embedded scripts.

The supplied build was compiled with SDK 35 and checked with apksigner and zipalign. Automated checks covered Java parsing, ledger arithmetic and screen controllers with simulated devices. There was no physical device or Android emulator test. Before relying on the app, check your own notification format, payment-app return, file exports and backup restoration. You can exercise the handoff by opening your UPI app and returning without paying, then selecting **Not paid**.

