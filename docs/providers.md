# Providers

Generated from `src/catalogue/` by `pnpm providers`: do not edit. 362 providers: 362 declared, 0 recorded;
1966 typed operations, `(since)` on one that [reads only what changed](modules/client.md#a-list-that-reads-only-what-changed); webhooks: basic 9, ed25519 1, hmac 113, publicKey 4, standard 15, token 20. What waits is in the [waiting list](waiting-list.md).

| Provider | Categories | Sign-in | Operations | Webhook | Tier |
|---|---|---|---|---|---|
| [ActiveCampaign](https://developers.activecampaign.com/reference/authentication) | marketing | key | lists.list, contacts.list, contacts.get, contacts.create, contacts.update, subscriptions.create, campaigns.list, campaigns.get | — | declared |
| [Acuity Scheduling](https://developers.acuityscheduling.com/docs/oauth2) | calendar | OAuth 2, key | appointmentTypes.list, appointments.list, appointments.get, appointments.create | hmac | declared |
| [Affinity](https://developer.affinity.co/pages/external-api-v2/authentication) | crm | key | persons.list, persons.get, persons.create, persons.update, companies.list, opportunities.list | — | declared |
| [AfterShip](https://www.aftership.com/docs/tracking/quickstart/authentication) | ecommerce | OAuth 2, key | trackings.list, trackings.get, couriers.list | hmac | declared |
| [AgentMail](https://agentmail.to/docs/api-reference/auth/me) | mail | key | messages.list, messages.get, inboxes.list, drafts.create, messages.create | standard | declared |
| [Agile CRM](https://github.com/agilecrm/rest-api#authentication-) | crm | key | contacts.list, contacts.search, contacts.get, contacts.create, contacts.update, companies.list, deals.list | — | declared |
| [Aircall](https://developers.aircall.io/api-references) | phone | key | calls.transcript | — | declared |
| [Airtable](https://airtable.com/developers/web/api/authentication.md) | tasks | OAuth 2, key | records.list, records.get, records.create, records.update, bases.list | hmac | declared |
| [AlexisHR](https://docs.simployer.com/) | hr | key | employees.list, employees.get, departments.list, offices.list, leaves.list, leaves.get, leaveTypes.list | hmac | declared |
| [Allegro](https://developer.allegro.pl/tutorials/uwierzytelnianie-i-autoryzacja-zlq9e75GdIR) | ecommerce | OAuth 2 | checkoutForms.list, checkoutForms.get, offers.list | — | declared |
| [Amazon S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/VirtualHosting.html) | storage | key | objects.list, objects.get, objects.download | — | declared |
| [Anrok](https://apidocs.anrok.com/) | finance | key | customers.list, customers.get, customers.create, transactions.list, transactions.get, products.list, productTaxCategories.list | — | declared |
| [api.video](https://docs.api.video/reference/authentication-guide) | storage | key | videos.list, videos.get, videos.create | hmac | declared |
| [Apollo](https://docs.apollo.io/reference/authentication) | sales | key | — | — | declared |
| [Asana](https://developers.asana.com/docs/oauth) | tasks | OAuth 2, key | tasks.list, tasks.get, tasks.create, tasks.update, projects.list | — | declared |
| [Ashby](https://developers.ashbyhq.com/reference/authentication) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, applications.list, interviewPlans.list, interviewStages.list, users.list, notes.create | hmac | declared |
| [Atlas](https://developers.atlas.so/reference/getting-started-with-your-api) | support | key | conversations.list, conversations.get, conversations.update, messages.list, messages.create, customers.list | — | declared |
| [Attentive](https://docs.attentive.com/docs/authentication) | marketing | OAuth 2, key | subscriptions.create, users.create, events.create | hmac | declared |
| [Attio](https://docs.attio.com/rest-api/guides/authentication) | crm | OAuth 2, key | — | — | declared |
| [Avalara AvaTax](https://developer.avalara.com/avatax/authentication-in-rest/) | finance | key | companies.list, customers.list, customers.get, transactions.list, transactions.get, items.list, taxCodes.list | — | declared |
| [Avoma](https://help.avoma.com/api-integration-for-avoma) | meetings | key | meetings.list, meetings.get, transcriptions.get | hmac | declared |
| [AWeber](https://api.aweber.com/#tag/Authentication-Overview) | marketing | OAuth 2 | lists.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, broadcasts.list, broadcasts.get | — | declared |
| [Ayrshare](https://www.ayrshare.com/docs/apis/overview) | marketing | key | accounts.list, posts.list, posts.get, posts.create | — | declared |
| [Azure DevOps](https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops) | code | OAuth 2, key | repositories.list, repositories.get, pullRequests.list, pullRequests.get, pullRequests.create, projects.list | — | declared |
| [Backblaze B2](https://www.backblaze.com/apidocs/introduction-to-the-s3-compatible-api) | storage | key | objects.list, objects.get, objects.download | — | declared |
| [BambooHR](https://documentation.bamboohr.com/docs/getting-started.md) | hr | OAuth 2, key | employees.list, employees.get, timeOffRequests.list, timeOffRequests.get, timeOffRequests.create, timeOffTypes.list | — | declared |
| [Baremetrics](https://developers.baremetrics.com/reference/authentication) | finance | key | sources.list, customers.list, customers.get, customers.create, subscriptions.list, subscriptions.get, plans.list, charges.list, charges.get, refunds.list, refunds.get | — | declared |
| [Better Stack](https://betterstack.com/docs/uptime/api/getting-started-with-uptime-api/) | monitoring | key | incidents.list, incidents.get, incidents.create, incidents.update, monitors.list | — | declared |
| [BigCommerce](https://docs.bigcommerce.com/developer/docs/overview/api-fundamentals/api-accounts) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get | token | declared |
| [BILL](https://developer.bill.com/docs/token-based-sign-in) | finance | token | customers.list, customers.get, invoices.list, invoices.get, chartOfAccounts.list, bills.list, bills.get, items.list | — | declared |
| [Bitbucket](https://developer.atlassian.com/cloud/bitbucket/rest/intro/#authentication) | code | OAuth 2, key | repositories.list, repositories.get, pullRequests.list, pullRequests.get, pullRequests.create | hmac | declared |
| [Bitly](https://dev.bitly.com/docs/getting-started/authentication/) | marketing | OAuth 2, key | groups.list, bitlinks.list, bitlinks.get, bitlinks.create, bsds.list | — | declared |
| [Bonusly](https://docs.bonus.ly/docs/authentication.md) | hr | key | users.list, users.get, bonuses.list | — | declared |
| [Box](https://developer.box.com/guides/authentication/oauth2/without-sdk) | storage | OAuth 2 | items.list, files.get, versions.list | hmac | declared |
| [Braintree](https://developer.paypal.com/braintree/graphql/guides/making_api_calls/) | finance | key | customers.search, customers.get, customers.create, customers.update, transactions.search, transactions.get, subscriptions.search, subscriptions.get, plans.list | — | declared |
| [Brandfolder](https://developers.smartsheet.com/api/brandfolder/guides/basics/authentication) | storage | key | brandfolders.list, sections.list, sections.create, assets.list, assets.get | — | declared |
| [Braze](https://www.braze.com/docs/api/basics) | marketing | key | segments.list, users.search, users.create, campaigns.list, campaigns.get | — | declared |
| [Breakcold](https://docs.breakcold.com/api/authentication) | crm | key | — | hmac | declared |
| [Breezy HR](https://developer.breezy.hr/reference/authorization) | hr | key | companies.list, positions.list, positions.get, candidates.list, candidates.get, candidates.create, notes.create | hmac | declared |
| [Brevo](https://developers.brevo.com/docs/apps-public-apps) | mail | OAuth 2, key, token | emails.list, emails.get, domains.list, emails.create | token | declared |
| [Brex](https://developer.brex.com/guides/partner_authentication) | finance | OAuth 2, key | accounts.list, accounts.get, transactions.list, cards.list, users.list, vendors.list, vendors.get, vendors.create | standard | declared |
| [Buffer](https://developers.buffer.com/guides/authentication.html) | marketing | OAuth 2, key | channels.list, posts.list, posts.get | — | declared |
| [Buildkite](https://buildkite.com/docs/apis/rest-api#authentication) | code | key | builds.list, builds.get, builds.create, pipelines.list | hmac | declared |
| [Bunny Storage](https://bunny.net/docs/storage/http) | storage | key | files.list, files.listRoot, files.download | — | declared |
| [Bunny Stream](https://bunny.net/docs/stream/authentication) | storage | key | videos.list, videos.get, collections.list, collections.create | hmac | declared |
| [Buttondown](https://docs.buttondown.com/api-authentication) | marketing | key | tags.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, emails.list, emails.get, emails.create | hmac | declared |
| [Bynder](https://developers.bynder.com/getting-started) | storage | OAuth 2 | collections.list, assets.list, assets.get, assets.download | — | declared |
| [Cafe24](https://apidocs.cafe24.com/en/docs/guide/oauth2-authentication) | ecommerce | OAuth 2 | products.list, products.get, orders.list, orders.get, customers.list, customers.get | — | declared |
| [Cal.com](https://cal.com/docs/api-reference/v2/introduction) | calendar | key | eventTypes.list, bookings.list, bookings.get, bookings.create | hmac | declared |
| [Calendly](https://developer.calendly.com/docs/authentication/creating-an-oauth-app) | calendar | OAuth 2, key | eventTypes.list, scheduledEvents.list, scheduledEvents.get, invitees.create | hmac | declared |
| [Campaign Monitor](https://www.campaignmonitor.com/api/v3-3/getting-started/) | marketing | OAuth 2, key | lists.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, campaigns.list, campaigns.create | — | declared |
| [Capsule](https://developer.capsulecrm.com/v2/overview/authentication) | crm | OAuth 2, key | parties.list, parties.get, parties.create, parties.update, parties.search, opportunities.list | — | declared |
| [Certn](https://centric-api-docs.certn.co/reference/authentication.md) | hr | key | cases.list, cases.get | hmac | declared |
| [Chargebee](https://apidocs.chargebee.com/docs/api/auth) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, transactions.list, transactions.get, subscriptions.list, subscriptions.get, items.list | basic | declared |
| [ChargeOver](https://developer.chargeover.com/docs/api-information/authentication/curl/) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, transactions.list, transactions.get, subscriptions.list, subscriptions.get, items.list | token | declared |
| [ChartMogul](https://dev.chartmogul.com/docs/authentication) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, transactions.get, subscriptions.list, plans.list | — | declared |
| [Chatwoot](https://developers.chatwoot.com/api-reference/profile/fetch-user-profile) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, contacts.list | hmac | declared |
| [Chatwork](https://developer.chatwork.com/docs/endpoints) | chat | OAuth 2, key | rooms.list, messages.list, messages.create, contacts.list | hmac | declared |
| [Checkr](https://docs.checkr.com/partners/getting-started) | hr | OAuth 2, key | candidates.list, candidates.get | hmac | declared |
| [Circleback](https://circleback.ai/docs/api) | meetings | key | meetings.list, meetings.search, meetings.get, transcripts.get | hmac | declared |
| [CircleCI](https://circleci.com/docs/api/v3/conventions.md) | code | key | runs.list, runs.get, runs.create, projects.list | hmac | declared |
| [Clay](https://developers.clay.com/public-api/authentication) | sales | key | — | hmac | declared |
| [ClickUp](https://developer.clickup.com/docs/authentication) | tasks | OAuth 2, key | tasks.list, tasks.get, tasks.create, tasks.update, lists.list | hmac | declared |
| [Clockify](https://docs.clockify.me/#section/Authentication) | hr | key | workspaces.list, users.list, projects.list, clients.list, timeEntries.list, timeEntries.get, timeEntries.create, timeOffRequests.list, timeOffPolicies.list, assignments.list | — | declared |
| [Close](https://developer.close.com/api/overview/oauth-authentication) | crm | OAuth 2, key | contacts.list, contacts.get, contacts.create, contacts.update, contacts.search, leads.list, opportunities.list | hmac | declared |
| [Cloudflare R2](https://developers.cloudflare.com/api/resources/r2/subresources/buckets/methods/list/) | storage | key | buckets.list, objects.list, objects.download | — | declared |
| [Cloudinary](https://cloudinary.com/documentation/admin_api#overview) | storage | key | resources.list, resources.get, folders.list, usage.get, folders.create | — | declared |
| [Clover](https://docs.clover.com/dev/docs/high-trust-app-auth-flow) | ecommerce | OAuth 2 | items.list, items.get, orders.list, orders.get, customers.list, customers.get | token | declared |
| [Superhuman Docs (formerly Coda)](https://docs.superhuman.com/developers/apis/v1#operation/whoami) | docs | key | pages.list, pages.get, pages.create, pages.update, docs.list | — | declared |
| [Cognism](https://developers.cognism.com/#authentication) | sales | key | contacts.search, contacts.get, accounts.search, accounts.get | — | declared |
| [commercetools](https://docs.commercetools.com/api/authorization) | ecommerce | token | products.list, products.get, orders.list, orders.get, customers.list, customers.get, inventory.list, reviews.list, reviews.get | — | declared |
| [Confluence](https://developer.atlassian.com/cloud/confluence/oauth-2-3lo-apps/) | docs | OAuth 2 | pages.list, pages.get, pages.create, pages.update, spaces.list | — | declared |
| [Connecteam](https://developer.connecteam.com/docs/authentication-1) | hr | key, token | users.list, timeClocks.list, timeActivities.list, timeOffRequests.list, policyTypes.list, schedulers.list, shifts.list | token | declared |
| [Constant Contact](https://v3.developer.constantcontact.com/api_guide/oauth2-authorization/server-flow) | marketing | OAuth 2 | contactLists.list, contacts.list, contacts.get, contacts.create, emailCampaigns.list, emailCampaigns.get | — | declared |
| [Couchdrop](https://developers.couchdrop.io/domains-and-accounts/master) | storage | key | items.list, items.get, items.download | — | declared |
| [Crisp](https://docs.crisp.chat/guides/rest-api/authentication/website-token/) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, people.list | — | declared |
| [Cronofy](https://docs.cronofy.com/api-reference/authorization/individual-connect/request-authorization/) | calendar | OAuth 2 | calendars.list, events.list, events.create | hmac | declared |
| [Culture Amp](https://docs.api.cultureamp.com/docs/customer-guide-authentication.md) | hr | token | employees.list, employees.get, performanceCycles.list, managerReviews.list | — | declared |
| [Customer.io](https://docs.customer.io/accounts/settings/managing-credentials) | marketing | key | segments.list, customers.search, customers.get, newsletters.list, newsletters.get | hmac | declared |
| [Customerly](https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_me_me_getme) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, contacts.list | — | declared |
| [Daily](https://docs.daily.co/docs/rest-api/authentication) | meetings | key | rooms.list, rooms.get, recordings.list, rooms.create, rooms.update | — | declared |
| [Deel](https://developer.deel.com/api/oauth) | hr | OAuth 2, key | people.list, people.get, organizationStructures.list, locations.list, timeOffRequests.list, policies.list | hmac | declared |
| [Demio](https://api-docs.demio.com/) | meetings | key | events.list, events.get | — | declared |
| [Deputy](https://developer.deputy.com/docs/using-oauth-20) | hr | OAuth 2, key | employees.list, timesheets.list, timesheets.get, rosters.list, leaveRequests.list, leaveRequests.get, leaveRequests.create, leaveRules.list, locations.list | — | declared |
| [DevRev](https://developer.devrev.ai/about/authentication) | support | key | works.list, works.get, works.create, works.update, timelineEntries.list, timelineEntries.create, revUsers.list | — | declared |
| [DigitalOcean Spaces](https://docs.digitalocean.com/reference/api/spaces/) | storage | key | objects.list, objects.get, objects.download | — | declared |
| [Discord](https://docs.discord.com/developers/reference) | chat | key | — | ed25519 | declared |
| [Dixa](https://docs.dixa.io/openapi/dixa-api/v1/organization/getorganization) | support | key | conversations.search, conversations.get, conversations.create, messages.list, messages.create, notes.create, endUsers.list | hmac | declared |
| [Donorbox](https://github.com/donorbox/donorbox-api#make-api-calls-to-donorbox) | finance | key | donors.list, donations.list, plans.list | — | declared |
| [Drift](https://devdocs.drift.com/docs/authentication-and-scopes) | support | OAuth 2, key | conversations.list, conversations.get, conversations.create, messages.list, messages.create | token | declared |
| [Dropbox](https://docs.dropboxapi.com/dropbox-api/docs/get-started/authorization) | storage | OAuth 2 | files.get, revisions.list, usage.get, folders.create, files.download | hmac | declared |
| [Dub](https://dub.co/docs/api-reference/authentication.md) | marketing | OAuth 2, key | links.list, links.get, links.create | hmac | declared |
| [EasyPost](https://docs.easypost.com/docs/authentication) | ecommerce | key | shipments.list, shipments.get, carrierAccounts.list | basic | declared |
| [Easyship](https://developers.easyship.com/docs/how-to-authorize-easyship-user) | ecommerce | OAuth 2, key | shipments.list, shipments.get, couriers.list | — | declared |
| [Visma e-conomic](https://restdocs.e-conomic.com/) | finance | key | accounts.get, customers.get, invoices.get | — | declared |
| [eDesk](https://developers.edesk.com/reference/whoami) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, messages.list, messages.create, contacts.list, channels.list | — | declared |
| [EmailOctopus](https://emailoctopus.com/api-documentation/v2) | marketing | key | lists.list, contacts.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get | hmac | declared |
| [Employment Hero](https://developer.employmenthero.com/api-references/authentication/obtain-access-token.md) | hr | OAuth 2 | organisations.list, employees.list, employees.get, teams.list, workLocations.list, leaveRequests.list, leaveRequests.get, leaveCategories.list | — | declared |
| [Encharge](https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Authentication) | marketing | key | segments.list, people.list, people.get | — | declared |
| [Everhour](https://developers.everhour.com/oauth-reference.md) | hr | OAuth 2, key | users.list, projects.list, clients.list, timeRecords.list, assignments.list, timeOffTypes.list | — | declared |
| [Exa](https://exa.ai/docs/reference/search) | search | key | — | — | declared |
| [Factorial](https://apidoc.factorialhr.com/docs/authentication) | hr | OAuth 2, key | employees.list, employees.get, teams.list, locations.list, leaves.list, leaves.get, leaveTypes.list | token | declared |
| [FastSpring](https://developer.fastspring.com/reference/api-overview) | finance | key | accounts.list, accounts.get, accounts.create, accounts.update, orders.list, orders.get, subscriptions.list, subscriptions.get, products.list, invoices.get | hmac | declared |
| [Fathom](https://developers.fathom.ai/quickstart) | meetings | key | — | — | declared |
| [Fatture in Cloud](https://developers.fattureincloud.it/docs/authentication/code-flow/vanilla-code/) | finance | OAuth 2, key | clients.list, clients.get, clients.create, invoices.list, invoices.get, expenses.list, expenses.get, products.list, vatTypes.list | — | declared |
| [Fellow](https://developers.fellow.ai/reference/authentication-1) | meetings | key | recordings.list, recordings.get | standard | declared |
| [Figma](https://developers.figma.com/docs/rest-api/oauth-apps/) | design | OAuth 2, key | — | — | declared |
| [Files.com](https://developers.files.com/rest/overview/authentication/) | storage | key | files.get, folders.create, files.download | — | declared |
| [Firecrawl](https://docs.firecrawl.dev/api-reference/v2-introduction) | search | OAuth 2, key | — | — | declared |
| [Fireflies](https://docs.fireflies.ai/fundamentals/authorization) | meetings | key | user | hmac | declared |
| [FirstPromoter](https://docs.firstpromoter.com/api-reference-v2/api-admin/authentication) | marketing | key | campaigns.list, promoters.list, promoters.get, referrals.list, commissions.list, payouts.list | token | declared |
| [Flodesk](https://developers.flodesk.com/#section/Authentication) | marketing | OAuth 2, key | segments.list, subscribers.list, subscribers.get, subscribers.create | — | declared |
| [Flutterwave](https://developer.flutterwave.com/v4/docs/authentication) | finance | token | customers.list, customers.search, customers.get, customers.create, charges.list, charges.get, refunds.list, refunds.get, settlements.list, settlements.get | hmac | declared |
| [folk](https://developer.folk.app/api-reference/authentication) | crm | key | people.list, people.search, people.get, people.create, people.update, companies.list, deals.list | standard | declared |
| [Formstack](https://developers.formstack.com/reference/authentication) | marketing | key | forms.list, forms.get, submissions.list, submissions.get | — | declared |
| [Fortnox](https://www.fortnox.se/developer/authorization) | finance | OAuth 2 | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, accounts.list, supplierInvoices.list, supplierInvoices.get, articles.list | — | declared |
| [Frame.io](https://developer.frame.io/platform/v4/docs/guides/authentication/overview) | storage | OAuth 2 | accounts.list, projects.list, folders.list, folders.create, files.list, files.get, files.download | hmac | declared |
| [FreeAgent](https://dev.freeagent.com/docs/oauth) | finance | OAuth 2 | contacts.list (since), contacts.get, contacts.create, contacts.update, invoices.list, invoices.get, invoices.create, categories.list, bills.list, bills.get, priceListItems.list | — | declared |
| [FreshBooks](https://www.freshbooks.com/api/authentication) | finance | OAuth 2 | clients.list, clients.get, clients.create, invoices.list, invoices.get, invoices.create, bills.list, bills.get, items.list, taxes.list | — | declared |
| [Freshchat](https://developers.freshchat.com/api/#authentication) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, users.list (since), channels.list | publicKey | declared |
| [Freshdesk](https://developers.freshdesk.com/api/#authentication) | support | key | tickets.list, tickets.search, tickets.get, tickets.create, tickets.update, conversations.list, conversations.create, notes.create, contacts.list, contacts.search | — | declared |
| [Freshsales](https://developers.freshworks.com/crm/api/#authentication) | crm | key | contacts.list, contacts.search, contacts.get, contacts.create, contacts.update, accounts.list, deals.list | — | declared |
| [Freshservice](https://api.freshservice.com/#authentication) | support | key | tickets.list, tickets.search, tickets.get, tickets.create, tickets.update, conversations.list, conversations.create, notes.create, requesters.list | — | declared |
| [Front](https://dev.frontapp.com/docs/oauth) | support, mail | OAuth 2, key | conversations.list, conversations.search, conversations.get, inboxes.list, drafts.create, messages.create, conversations.update, messages.list, replies.create, comments.create, contacts.list | hmac | declared |
| [GetResponse](https://apidocs.getresponse.com/v3/authentication) | marketing | OAuth 2, key | campaigns.list, contacts.list, contacts.get, contacts.create, contacts.update, newsletters.list, newsletters.get | — | declared |
| [Gist](https://developers.getgist.com/docs/working-with-oauth) | support | OAuth 2, key | conversations.list, conversations.search, conversations.get, conversations.update, messages.list, messages.create, contacts.list | token | declared |
| [GitBook](https://gitbook.com/docs/developers/gitbook-api/authentication) | docs | key | pages.list, pages.get, spaces.list | — | declared |
| [GitHub](https://docs.github.com/en/rest/authentication/authenticating-to-the-rest-api) | code | OAuth 2, key | — | — | declared |
| [GitLab](https://docs.gitlab.com/api/rest/authentication/) | code | OAuth 2, key | — | standard | declared |
| [Givebutter](https://docs.givebutter.com/api-reference/authentication) | finance | key | contacts.list, contacts.get, contacts.create, transactions.list, transactions.get, plans.list, plans.get, payouts.list, payouts.get | — | declared |
| [Gladly](https://developer.gladly.com/rest/#section/Authentication) | support | key | conversations.list, conversations.get, conversations.update, conversationItems.list, replies.create, notes.create, customers.search, inboxes.list | basic | declared |
| [GoCardless](https://docs.gocardless.com/docs/api-reference/oauth-reference) | finance | OAuth 2, key | customers.list, customers.get, payments.list, payments.get, subscriptions.list, subscriptions.get, refunds.list, refunds.get, payouts.list, payouts.get | hmac | declared |
| [Gong](https://help.gong.io/apidocs/introduction) | meetings | key | calls.list, calls.get, transcripts.list | — | declared |
| [Google](https://developers.google.com/identity/protocols/oauth2/web-server) | mail, calendar | OAuth 2 | — | token | declared |
| [Google Cloud Storage](https://cloud.google.com/storage/docs/oauth-scopes) | storage | OAuth 2 | buckets.list, objects.list, objects.get, objects.download, objects.create | — | declared |
| [Google Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) | storage | OAuth 2 | files.get, revisions.list, quota.get, folders.create, files.create, files.download | — | declared |
| [Google Meet](https://developers.google.com/workspace/meet/api/guides/authenticate-authorize) | meetings | OAuth 2 | conferenceRecords.list, conferenceRecords.get, recordings.list | — | declared |
| [GoTo Meeting](https://developer.goto.com/guides/Authentication/03_HOW_accessToken/) | meetings | OAuth 2 | meetings.list, meetings.get, meetings.create, meetings.update | — | declared |
| [Grain](https://developers.grain.com/authentication.html) | meetings | OAuth 2, key | recordings.list, recordings.get, transcripts.get | — | declared |
| [Granola](https://docs.granola.ai/introduction) | meetings | key | — | — | declared |
| [Greenhouse](https://harvestdocs.greenhouse.io/docs/authentication) | hr | OAuth 2, token | jobs.list, candidates.list, applications.list, jobInterviewStages.list, users.list, notes.create | hmac | declared |
| [Groove](https://www.groovehq.com/docs) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, messages.list, messages.create, customers.list | — | declared |
| [Guru](https://developer.getguru.com/docs/getting-started) | docs | key | cards.search, cards.get, cards.create, cards.update, collections.list | — | declared |
| [Gusto](https://docs.gusto.com/app-integrations/docs/oauth2) | hr | OAuth 2 | employees.list, employees.get, departments.list, locations.list, timeOffRequests.list, timeOffPolicies.list | — | declared |
| [HappyFox](https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, notes.create, users.list | — | declared |
| [Harvest](https://help.getharvest.com/api-v2/authentication-api/authentication/authentication/) | finance | OAuth 2, key | clients.list (since), clients.get, clients.create, clients.update, invoices.list, invoices.get, expenses.list, expenses.get | — | declared |
| [HelpCrunch](https://docs.helpcrunch.com/en/rest-api-v1/api-setup-v1) | support | key | chats.list, chats.search, chats.get, chats.create, chats.update, messages.list, messages.create, applications.list, customers.list, customers.search | hmac | declared |
| [Help Scout](https://developer.helpscout.com/mailbox-api/overview/authentication/) | support, mail | OAuth 2 | conversations.list, conversations.get, inboxes.list, conversations.create, drafts.create, conversations.update, threads.list, threads.create, notes.create, customers.list (since) | hmac | declared |
| [Help Scout Docs](https://developer.helpscout.com/docs-api/) | docs | key | articles.list, articles.search, articles.get, articles.create, articles.update, collections.list | — | declared |
| [Helpwise](https://helpwise.io/developers/) | support | key | conversations.list, conversations.get, contacts.list, contacts.search | — | declared |
| [HiBob](https://apidocs.hibob.com/reference/authorization.md) | hr | key | people.search, timeOffRequests.list, timeOffRequests.get, policyTypes.list | — | declared |
| [Hiver](https://developer.hiverhq.com/hiver-api) | support | key | inboxes.list, conversations.list, conversations.get, conversations.update, notes.create | — | declared |
| [Holded](https://www.holded.com/en-us/developers/authentication) | finance | key | contacts.list, contacts.get, contacts.create, contacts.update, invoices.list, invoices.get, accounts.list, purchases.list, purchases.get, products.list, taxes.list | hmac | declared |
| [Homebase](https://docs.joinhomebase.com/reference/authentication-1) | hr | key | locations.list, employees.list, shifts.list, timecards.list, timecards.get | — | declared |
| [Honeybadger](https://docs.honeybadger.io/api/v3/authentication/) | monitoring | key | faults.list, faults.get, faults.update, projects.list | token | declared |
| [HubSpot](https://developers.hubspot.com/docs/api-reference/legacy/authentication/oauth-tokens/v1/migration-guide) | crm | OAuth 2, key | — | — | declared |
| [Hubstaff](https://developer.hubstaff.com/authentication/) | hr | key | organizations.list, members.list, projects.list, clients.list, timeOffRequests.list, timeOffRequests.get, timeOffPolicies.list, attendanceShifts.list | hmac | declared |
| [Humaans](https://docs.humaans.io/api/#authentication) | hr | key | people.list, people.get, orgUnits.list, locations.list, timeAway.list, timeAway.get, timeAwayTypes.list | standard | declared |
| [Hunter](https://hunter.io/api-documentation/v2#authentication) | sales | key | people.search, people.get, companies.search, companies.get | — | declared |
| [ImageKit](https://imagekit.io/docs/api-overview) | storage | key | files.list, files.get, versions.list, usage.get, folders.create | — | declared |
| [imgix](https://docs.imgix.com/en-US/apis/management/overview) | storage | key | assets.list, assets.get | — | declared |
| [incident.io](https://docs.incident.io/api-reference/introduction) | monitoring | key | incidents.list, incidents.get, incidents.create, incidents.update, severities.list | — | declared |
| [Insightly](https://support.insight.ly/hc/en-us/articles/204061444-Working-with-the-Insightly-Web-API) | crm | key | contacts.list, contacts.search, contacts.get, contacts.create, contacts.update, organisations.list, opportunities.list | — | declared |
| [Instantly](https://developer.instantly.ai/getting-started/authorization) | sales | key | campaigns.list, leads.list, leads.get, leads.create, leads.update | — | declared |
| [Intercom](https://developers.intercom.com/docs/references/rest-api/api.intercom.io/admins/identifyadmin) | support | OAuth 2, key | conversations.list, conversations.search, conversations.get, conversations.update, replies.create, contacts.list | hmac | declared |
| [Invoice Ninja](https://api-docs.invoicing.co/) | finance | key | clients.list, clients.get, clients.create, invoices.list, invoices.get, products.list, taxRates.list, expenses.list, expenses.get | — | declared |
| [Iterable](https://api.iterable.com/api/docs) | marketing | key | lists.list, users.get, users.create, subscriptions.create, events.create, campaigns.list, campaigns.get, campaigns.create | token | declared |
| [Jiminny](https://jiminny.github.io/customer-api-docs/swagger.yaml) | meetings | key | activities.list, activities.get, transcriptions.get | — | declared |
| [Jira](https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/) | tasks | OAuth 2 | — | — | declared |
| [Jira Service Management](https://developer.atlassian.com/cloud/jira/service-desk/oauth-2-authorization-code-grants-3lo-for-apps/) | support | OAuth 2 | requests.list, requests.get, comments.list | — | declared |
| [Jotform](https://api.jotform.com/docs/) | marketing | key | forms.list, forms.get, submissions.list, submissions.get | — | declared |
| [JumpCloud](https://docs.jumpcloud.com/api/1.0/index.html) | hr | key | systemUsers.list, systemUsers.get, userGroups.list | — | declared |
| [Justworks](https://developer.justworks.com/docs/authentication/oauth) | hr | OAuth 2 | members.list, members.get, departments.list, timeOffRequests.list, timeOffPolicies.list | hmac | declared |
| [Keap](https://developer.keap.com/docs/resources/personal-access-tokens) | crm | key | contacts.list, contacts.get, contacts.create, companies.list, opportunities.list | — | declared |
| [Kenjo](https://kenjo.readme.io/reference/post_auth-login) | hr | token | employees.list, employees.get, departments.list, offices.list, timeOffRequests.list, timeOffTypes.list | — | declared |
| [Kit](https://developers.kit.com/api-reference/authentication) | marketing | OAuth 2, key | tags.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, broadcasts.list, broadcasts.get | hmac | declared |
| [Klaviyo](https://developers.klaviyo.com/en/docs/set_up_oauth) | marketing | OAuth 2, key | profiles.list, profiles.get, profiles.create, profiles.update, lists.list, subscriptions.create, campaigns.list, campaigns.get, events.create | hmac | declared |
| [Krisp](https://meeting-api-docs.krisp.ai/reference/get_me) | meetings | key | meetings.list, meetings.get | token | declared |
| [Kustomer](https://developer.kustomer.com/docs/get-started/api-keys-and-roles) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, notes.create, customers.list | hmac | declared |
| [Kustomer (user)](https://developer.kustomer.com/docs/get-started/oauth) | support | OAuth 2 | conversations.list, conversations.get, messages.list, customers.list | — | declared |
| [Lago](https://getlago.com/docs/auth) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, payments.list, payments.get, subscriptions.list, subscriptions.get, plans.list | standard | declared |
| [Lattice](https://developers.lattice.com/docs/authentication-1.md) | hr | key | users.list, users.get, departments.list, reviewCycles.list, reviews.list, goals.list, goals.get, feedbacks.list | — | declared |
| [Leadfeeder (formerly Dealfront)](https://docs.leadfeeder.com/api/public/authentication-354547m0) | sales | key | contacts.search, contacts.get, companies.search, companies.get | — | declared |
| [LeadIQ](https://leadiqhelp.zendesk.com/hc/en-us/articles/29375289152795-LeadIQ-Public-API-Guide) | sales | key | people.search, people.get, companies.search, companies.get | — | declared |
| [lemlist](https://developer.lemlist.com/api-reference/getting-started/authentication) | sales | key | campaigns.list, contacts.list, contacts.get, contacts.create, contacts.update, leads.create | — | declared |
| [Lever](https://hire.lever.co/developer/documentation#authentication) | hr | OAuth 2, key | opportunities.list, opportunities.get, postings.list, postings.get, stages.list, users.list, notes.create | — | declared |
| [Lexware Office](https://developers.lexware.io/partner/docs/) | finance | OAuth 2, key | contacts.list, contacts.get, contacts.create, invoices.list, invoices.get, invoices.create, accounts.list, bills.list, bills.get, items.list | publicKey | declared |
| [Lightspeed Retail (X-Series)](https://x-series-api.lightspeedhq.com/docs/authorization) | ecommerce | OAuth 2 | products.list, products.get, sales.list, sales.get, customers.list, customers.get, outlets.list | — | declared |
| [LINE](https://developers.line.biz/en/reference/messaging-api/#get-bot-info) | chat | key | messages.create, followers.list | hmac | declared |
| [Linear](https://linear.app/developers/graphql#authentication) | tasks | OAuth 2, key | issues.list, issues.get, issues.create, issues.update, teams.list | hmac | declared |
| [Akamai Object Storage](https://techdocs.akamai.com/linode-api/reference/get-started) | storage | OAuth 2, key | buckets.list, objects.list | — | declared |
| [LiveAgent](https://support.liveagent.com/741982-API-key) | support | key | tickets.list, tickets.get, tickets.create, messages.list, contacts.list | — | declared |
| [Loop Returns](https://docs.loopreturns.com/api-reference/authentication.md) | ecommerce | key | returns.list, returns.get | hmac | declared |
| [Loops](https://loops.so/docs/api-reference/intro) | marketing | key | lists.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get, campaigns.create, events.create | standard | declared |
| [Loyverse](https://developer.loyverse.com/docs/) | ecommerce | OAuth 2, key | items.list, items.get, receipts.list, receipts.get, customers.list, customers.get, stores.list, inventoryLevels.list | hmac | declared |
| [Lusha](https://docs.lusha.com/authentication) | sales | key | — | — | declared |
| [Mailchimp](https://mailchimp.com/developer/marketing/api-concepts/authentication/) | marketing | OAuth 2, key | lists.list, members.list, members.get, members.create, members.update, campaigns.list, campaigns.get, campaigns.create | hmac | declared |
| [MailerLite](https://developers.mailerlite.com/getting-started) | marketing | key | groups.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, campaigns.list, campaigns.get, campaigns.create | hmac | declared |
| [Mailgun](https://documentation.mailgun.com/docs/mailgun/api-reference/mg-auth) | mail | key | domains.list, events.list, messages.get, messages.create | — | declared |
| [Mailjet](https://dev.mailjet.com/openapi/openapi-mailjet/settings/get_v3_user) | marketing, mail | key | messages.list, messages.get, dns.list, messages.create, contactLists.list, contacts.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get | basic | declared |
| [Mattermost](https://docs.mattermost.com/api/reference/mattermost-api) | chat | OAuth 2, key | channels.list, posts.list, posts.create, users.list | — | declared |
| [Maxio Advanced Billing](https://developers.maxio.com/http/getting-started/authentication) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, invoices.create, subscriptions.list, subscriptions.get, products.list | hmac | declared |
| [Medusa](https://docs.medusajs.com/api/admin#2-api-token) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get, locations.list, inventoryItems.list, returns.list, returns.get | — | declared |
| [MeetGeek](https://docs.meetgeek.ai/api/getting-started/authorization) | meetings | key | meetings.list, meetings.get, transcripts.get | hmac | declared |
| [Mercado Libre](https://developers.mercadolibre.com.ar/en_us/authentication-and-authorization) | ecommerce | OAuth 2 | orders.search, orders.get, items.search, items.get | — | declared |
| [Mercado Pago](https://www.mercadopago.com.ar/developers/en/docs/checkout-api-payments/additional-content/security/oauth/creation) | finance | OAuth 2, key | customers.search, customers.get, customers.create, payments.search, payments.get, preapprovals.search, plans.search, preapprovals.get | — | declared |
| [Mercury](https://docs.mercury.com/docs/getting-started) | finance | key | accounts.list, accounts.get, transactions.list, transactions.get, cards.list, users.list, vendors.list, vendors.get | hmac | declared |
| [Metabase](https://www.metabase.com/articles/set-up-metabase-from-code-with-the-api) | analytics | token | — | — | declared |
| [Metabase (API key)](https://www.metabase.com/docs/latest/people-and-groups/api-keys) | analytics | key | — | — | declared |
| [Microsoft](https://learn.microsoft.com/en-us/graph/auth-v2-user) | mail, calendar | OAuth 2 | — | — | declared |
| [Missive](https://missiveapp.com/docs/developers/rest-api) | mail, support | key | conversations.list, conversations.get, sharedLabels.list, drafts.create, messages.create, conversations.update, messages.list, contacts.list | hmac | declared |
| [Mollie](https://docs.mollie.com/reference/authentication) | finance | OAuth 2, key | customers.list, customers.get, customers.create, salesInvoices.list, salesInvoices.get, salesInvoices.create, payments.list, payments.get, subscriptions.list, subscriptions.get | — | declared |
| [monday.com](https://developer.monday.com/api-reference/docs/authentication) | tasks | OAuth 2, key | items.list, items.get, items.create, items.update, boards.list | — | declared |
| [Moneybird](https://developer.moneybird.com/authentication.md) | finance | OAuth 2, key | contacts.list, contacts.get, contacts.create, contacts.update, salesInvoices.list, salesInvoices.get, salesInvoices.create, ledgerAccounts.list, purchaseInvoices.list, purchaseInvoices.get, products.list, taxRates.list | hmac | declared |
| [Mux](https://www.mux.com/docs/core/make-api-requests) | storage | key | assets.list, assets.get, assets.create, uploads.create | hmac | declared |
| [Netlify](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#authentication) | code | key | sites.list, builds.list, builds.get, builds.create | — | declared |
| [Notion](https://developers.notion.com/reference/authentication) | docs | key | pages.markdown | — | declared |
| [Nutshell](https://developers.nutshell.com/docs/api-authentication) | crm | key | contacts.list, contacts.get, contacts.create, accounts.list, leads.list | — | declared |
| [Nylas](https://developer.nylas.com/docs/v3/auth/hosted-oauth-accesstoken/) | mail, calendar | OAuth 2 | messages.list, messages.get, folders.list, drafts.create, messages.create, calendars.list, events.list, events.get, events.create, events.update | hmac | declared |
| [Exact Officient](https://apidocs.officient.io/docs/getting-started) | hr | OAuth 2, key | people.list, teams.list, calendarRequests.list, calendarRequests.get, eventTypes.list | — | declared |
| [Okta](https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/) | hr | OAuth 2, key | users.list, users.get, groups.list | token | declared |
| [Omnisend](https://api-docs.omnisend.com/reference/authentication) | marketing | key | segments.list, contacts.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get, events.create | — | declared |
| [OnceHub](https://help.oncehub.com/developers/overview/authentication/) | calendar | key | bookingCalendars.list, bookings.list, bookings.get, bookings.create | hmac | declared |
| [OneDrive](https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference) | storage | OAuth 2 | drives.list, items.list, items.get, versions.list, items.download | — | declared |
| [OneLogin](https://developers.onelogin.com/api-docs/2/oauth20-tokens/generate-tokens-2) | hr | token | users.list, users.get, groups.list | — | declared |
| [OneSignal](https://documentation.onesignal.com/docs/en/keys-and-ids) | marketing | key | segments.list, messages.list, messages.get, users.get, users.create, users.update, events.create | token | declared |
| [Orb](https://docs.withorb.com/api-reference/availability/check-availability) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, invoices.create, subscriptions.list, subscriptions.get, plans.list | hmac | declared |
| [Ortto](https://help.ortto.com/a-223-developer-guide) | marketing | key | audiences.list, people.list, people.create, subscriptions.create, events.create, campaigns.list | basic | declared |
| [Outline](https://www.getoutline.com/developers#description/oauth-20) | docs | OAuth 2, key | documents.list, documents.get, documents.create, documents.update, collections.list | — | declared |
| [Outreach](https://developers.outreach.io/api/getting-started) | sales | OAuth 2 | sequences.list, prospects.list, prospects.get, prospects.create, prospects.update, sequenceStates.create | hmac | declared |
| [Oyster HR](https://docs.oysterhr.com/docs/client-credentials-authorization.md) | hr | token | engagements.list, engagements.get, departments.list, timeOffRequests.list, timeOffRequests.get | token | declared |
| [Paddle](https://developer.paddle.com/api-reference/about/authentication) | finance | key | customers.list, customers.get, customers.create, customers.update, transactions.list, transactions.get, subscriptions.list, subscriptions.get, products.list | hmac | declared |
| [PagerDuty](https://docs.pagerduty.com/developer/authentication) | monitoring | OAuth 2, key | incidents.list, incidents.get, incidents.create, incidents.update, services.list | hmac | declared |
| [PartnerStack](https://docs.partnerstack.com/reference/auth) | marketing | key | groups.list, partnerships.list, partnerships.get, customers.list, rewards.list | — | declared |
| [Patreon](https://docs.patreon.com/#oauth) | finance | OAuth 2, key | campaigns.list, members.list, members.get | — | declared |
| [Paychex](https://developer.paychex.com/resources/authentication) | hr | token | companies.list, workers.list, workers.get, organizations.list, locations.list | — | declared |
| [Payhawk](https://payhawk.com/help/overview-of-the-payhawk-developer-api) | finance | key | accounts.list, accounts.get, expenses.list, expenses.get, cards.list, users.list, suppliers.list, suppliers.get, suppliers.create | — | declared |
| [PayPal](https://developer.paypal.com/api/rest/authentication/) | finance | token | invoices.list, invoices.get, invoices.create, transactions.list, subscriptions.list, subscriptions.get, products.list | — | declared |
| [Pennylane](https://pennylane.readme.io/docs/oauth-20-walkthrough) | finance | OAuth 2, key | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, invoices.create, accounts.list, bills.list, bills.get, items.list | hmac | declared |
| [People Data Labs](https://docs.peopledatalabs.com/docs/authentication) | sales | key | people.search, people.get, companies.search, companies.get | — | declared |
| [Personio](https://developer.personio.de/reference/post_v2-auth-token) | hr | token | persons.list, persons.get, orgUnits.list, workplaces.list, absencePeriods.list, absencePeriods.get, absenceTypes.list | hmac | declared |
| [Pinpoint](https://developers.pinpointhq.com/docs/authentication) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, applications.list, hiringWorkflows.list, users.list | hmac | declared |
| [Pipedrive](https://pipedrive.readme.io/docs/marketplace-oauth-authorization) | crm | OAuth 2, key | persons.list, persons.search, persons.get, persons.create, persons.update, organizations.list, deals.list | basic | declared |
| [Plain](https://www.plain.com/docs/graphql/authentication) | support | key | threads.list, threads.search, threads.get, timelineEntries.list, customers.list | hmac | declared |
| [Pleo](https://developers.pleo.io/docs/current/integration-design/auth/oauth/getting-set-up/oauth-client-configuration) | finance | OAuth 2 | accounts.list, transactions.list, transactions.get, users.list, vendors.list, vendors.get | — | declared |
| [Polar](https://polar.sh/docs/integrate/oauth2/connect) | finance | OAuth 2, key | customers.list, customers.get, customers.create, orders.list, orders.get, subscriptions.list, subscriptions.get, products.list | standard | declared |
| [Postmark](https://postmarkapp.com/developer/api/overview) | mail | key | messages.list, messages.get, messages.create | basic | declared |
| [Postscript](https://developers.postscript.io/docs/api-authentication) | marketing | key | subscribers.list, subscribers.get | — | declared |
| [PrestaShop Admin API](https://devdocs.prestashop-project.org/9/admin-api/authorization_server/internal_authorization/) | ecommerce | token | products.list, products.get, products.search | — | declared |
| [Printify](https://developers.printify.com/) | ecommerce | key | shops.list, products.list, products.get, orders.list, orders.get | hmac | declared |
| [Pydio Cells](https://docs.pydio.com/latest/developer-guide/introduction/authentication/) | storage | OAuth 2 | files.get, files.list | — | declared |
| [Pylon](https://docs.usepylon.com/pylon-docs/developer/api/authentication) | support | key | issues.list, issues.search, issues.get, issues.create, issues.update, messages.list, messages.create, notes.create, contacts.list, contacts.search | hmac | declared |
| [Qonto](https://docs.qonto.com/guides/authentication/oauth-flow.md) | finance | OAuth 2, key | accounts.list, accounts.get, transactions.list, transactions.get, cards.list, users.list, vendors.list, vendors.get | hmac | declared |
| [QuickBooks Online](https://developer.intuit.com/app/developer/qbo/docs/develop/authentication-and-authorization/oauth-2.0) | finance | OAuth 2 | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, accounts.list, bills.list, bills.get, items.list, taxRates.list | — | declared |
| [Ramp](https://docs.ramp.com/llms-guides/authorization.txt) | finance | OAuth 2, token | accounts.list, accounts.get, transactions.list, transactions.get, cards.list, users.list, vendors.list, vendors.get, vendors.create | hmac | declared |
| [Razorpay](https://razorpay.com/docs/api/authentication) | finance | OAuth 2, key | customers.list, customers.get, invoices.list, invoices.get, payments.list, payments.get, subscriptions.list, subscriptions.get, plans.list | hmac | declared |
| [Re:amaze](https://www.reamaze.com/api) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, contacts.list | — | declared |
| [Rebrandly](https://developers.rebrandly.com/docs/api-key-authentication.md) | marketing | key | workspaces.list, links.list, links.get, links.create, domains.list | — | declared |
| [Recall.ai](https://docs.recall.ai/reference/authentication) | meetings | key | recordings.list, recordings.get, transcripts.get | standard | declared |
| [Recharge](https://developer.rechargepayments.com/v2/authentication) | ecommerce | key | customers.list, customers.get, orders.list, orders.get, subscriptions.list, subscriptions.get, products.list, products.get | hmac | declared |
| [Recruitee](https://docs.recruitee.com/reference/getting-started) | hr | key | offers.list, offers.get, candidates.list, candidates.get, candidates.create, placements.list, stages.list | hmac | declared |
| [Recurly](https://recurly.com/developers/api/v2021-02-25/) | finance | key | accounts.list, accounts.get, accounts.create, invoices.list, invoices.get, transactions.list, transactions.get, subscriptions.list, subscriptions.get, plans.list | basic | declared |
| [Remote](https://developer.remote.com/docs/authorization-code-flow) | hr | OAuth 2, key | employments.list, employments.get, companyDepartments.list, timeoff.list, timeoff.get, timeoffTypes.list | hmac | declared |
| [Render](https://api-docs.render.com/reference/authentication) | code | key | deploys.list, deploys.get, deploys.create, services.list | standard | declared |
| [Reply.io](https://docs.reply.io/api-reference/authentication) | sales | key | sequences.list, contacts.list, contacts.get, contacts.create, contacts.update, contactLinks.create | — | declared |
| [Resend](https://resend.com/docs/api-reference/introduction) | mail | OAuth 2, key | emails.list, emails.get, domains.list, emails.create | standard | declared |
| [RevenueCat](https://www.revenuecat.com/docs/projects/oauth-setup) | finance | OAuth 2 | customers.list, customers.get, subscriptions.list, subscriptions.get, invoices.list, products.list | hmac | declared |
| [Rewardful](https://developers.rewardful.com/rest-api/overview) | marketing | key | campaigns.list, affiliates.list, affiliates.get, referrals.list, commissions.list, payouts.list | hmac | declared |
| [RocketReach](https://docs.rocketreach.co/reference/rocketreach-api-account) | sales | key | people.search, people.get, companies.search, companies.get | hmac | declared |
| [Rollbar](https://docs.rollbar.com/reference/getting-started-1) | monitoring | key | items.list, items.get, items.update | — | declared |
| [Sage Accounting](https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/authenticating/authentication.md) | finance | OAuth 2 | contacts.list, contacts.get, contacts.create, salesInvoices.list, salesInvoices.get, salesInvoices.create, ledgerAccounts.list, purchaseInvoices.list, purchaseInvoices.get, products.list, taxRates.list | — | declared |
| [Saleor](https://docs.saleor.io/api-usage/authentication) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get, warehouses.list | — | declared |
| [Salesflare](https://api.salesflare.com/docs) | crm | key | contacts.list, contacts.get, contacts.create, contacts.update, accounts.list, opportunities.list | — | declared |
| [Salesloft](https://developers.salesloft.com/docs/platform/api-basics/oauth-authentication/) | sales | OAuth 2, key | cadences.list, people.list, people.get, people.create, people.update, cadenceMemberships.create | hmac | declared |
| [SavvyCal](https://docs.savvycal.com/developers/authentication) | calendar | OAuth 2, key | links.list, events.list, events.get, events.create | — | declared |
| [Scaleway Object Storage](https://www.scaleway.com/en/docs/object-storage/api-clients/s3-api-support/) | storage | key | objects.list, objects.get, objects.download | — | declared |
| [Seafile](https://seafile-api.readme.io/reference/authentication) | storage | token | libraries.list, items.list, items.search, files.get, versions.list, usage.get, files.download, versions.download, folders.create | — | declared |
| [Sendcloud](https://sendcloud.dev/docs/getting-started/authentication) | ecommerce | key, token | orders.list, orders.get, shipments.list, shipments.get | hmac | declared |
| [Sender.net](https://api.sender.net/authentication/) | marketing | key | groups.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, campaigns.list, campaigns.get | hmac | declared |
| [Twilio SendGrid](https://www.twilio.com/docs/sendgrid/api-reference/users-api/retrieve-your-username) | mail, marketing | key | messages.search, messages.get, domains.list, emails.create, lists.list, contacts.search, contacts.get, contacts.create, singleSends.list, singleSends.get | — | declared |
| [Sentry](https://docs.sentry.io/api/auth/) | monitoring | key | issues.list, issues.get, issues.update, projects.list | hmac | declared |
| [SerpApi](https://serpapi.com/account-api) | search | key | — | — | declared |
| [sevdesk](https://api.sevdesk.de/#section/Authentication-and-Authorization) | finance | key | contacts.list, contacts.get, contacts.create, invoices.list, invoices.get, accounts.list, vouchers.list, vouchers.get, parts.list | — | declared |
| [7shifts](https://developers.7shifts.com/reference/authentication) | hr | key | companies.list, users.list, timePunches.list (since), timePunches.get, shifts.list, timeOff.list, timeOff.get | — | declared |
| [ShipBob](https://developer.shipbob.com/auth.md) | ecommerce | OAuth 2, key | orders.list, orders.get, products.list, products.get, inventory.list, locations.list, returns.list, returns.get | standard | declared |
| [ShipStation API (ShipEngine)](https://docs.shipstation.com/apis/shipengine/docs/guides/auth) | ecommerce | key | shipments.list, shipments.get, carriers.list, warehouses.list | publicKey | declared |
| [Shippo](https://docs.goshippo.com/o-auth-integrations/o-auth) | ecommerce | OAuth 2, key | orders.list, orders.get, shipments.list, shipments.get, carrierAccounts.list | hmac | declared |
| [ShipStation](https://docs.shipstation.com/authentication) | ecommerce | key | shipments.list, shipments.get, carriers.list, warehouses.list, inventory.list, products.list, products.get | publicKey | declared |
| [Shopify](https://shopify.dev/docs/api/admin-graphql) | ecommerce | OAuth 2, key | products.list, products.get, orders.list, orders.get, customers.list, customers.get | hmac | declared |
| [Shortcut](https://developer.shortcut.com/api/rest/v3#Authentication) | tasks | key | stories.search, stories.get, stories.create, stories.update, workflows.list | hmac | declared |
| [Short.io](https://developers.short.io/docs/creating-an-api-key.md) | marketing | key | domains.list, links.list, links.get, links.create | — | declared |
| [SimpleTexting](https://api-doc.simpletexting.com/#section/Authentication) | marketing | key | contactLists.list, contacts.list, contacts.get, campaigns.list, campaigns.get | hmac | declared |
| [Skio](https://code.skio.com/) | ecommerce | key | subscriptions.list, subscriptions.get, orders.list, orders.get, customers.list, products.list, products.get | — | declared |
| [Slack](https://docs.slack.dev/authentication/installing-with-oauth) | chat | OAuth 2 | — | hmac | declared |
| [Slite](https://developers.slite.com/docs/getting-started) | docs | key | notes.list, notes.get, notes.create, notes.update | — | declared |
| [Smartlead](https://helpcenter.smartlead.ai/en/articles/68-how-to-get-started-with-the-smartlead-api) | sales | key | — | standard | declared |
| [SmartRecruiters](https://developers.smartrecruiters.com/docs/authentication) | hr | key, token | candidates.list, candidates.get, jobs.list, jobs.get, hiringProcesses.list, users.list | token | declared |
| [Smartsheet](https://developers.smartsheet.com/api/smartsheet/guides/basics/authentication.md) | tasks | key | rows.list, rows.get, rows.create, rows.update, sheets.list | — | declared |
| [Snov.io](https://snov.io/api#Authentification) | sales | token | campaigns.list, lists.list, prospects.list, prospects.get, prospects.create, people.get | — | declared |
| [SparkPost](https://developers.sparkpost.com/api/) | mail | key | sendingDomains.list, transmissions.create | basic | declared |
| [Spendesk](https://developer.spendesk.com/reference/how-to-authenticate) | finance | OAuth 2, token | users.list, suppliers.list, suppliers.get | — | declared |
| [Sprout Social](https://api.sproutsocial.com/docs/#accessing-the-apis) | marketing | key, token | profiles.list, publishingPosts.get, publishingPosts.create | — | declared |
| [Square](https://developer.squareup.com/docs/oauth-api/overview) | finance, ecommerce | OAuth 2, key | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, payments.list, payments.get, subscriptions.search, subscriptions.get, items.list, orders.search, orders.get, locations.list, inventoryCounts.list | hmac | declared |
| [Squarespace](https://developers.squarespace.com/commerce-apis/authentication-and-permissions) | ecommerce | OAuth 2, key | products.list, products.get, orders.list, orders.get, customers.list, customers.get | hmac | declared |
| [Streak](https://streak.readme.io/docs/authentication) | crm | key | contacts.search, contacts.get, contacts.create, contacts.update, boxes.list, pipelines.list, teams.list | token | declared |
| [Stripe](https://docs.stripe.com/api/authentication) | finance | key | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, invoices.create, charges.list, charges.get, subscriptions.list, subscriptions.get, products.list | hmac | declared |
| [SumUp](https://developer.sumup.com/tools/authorization/oauth/) | ecommerce | OAuth 2, key | memberships.list, transactions.list, transactions.get | — | declared |
| [Supabase Storage](https://supabase.com/docs/guides/api/api-keys) | storage | key | buckets.list, buckets.create, objects.list, objects.create, objects.download | — | declared |
| [SurveyMonkey](https://api.surveymonkey.com/v3/docs) | marketing | OAuth 2 | surveys.list, surveys.get, responses.list, responses.get | hmac | declared |
| [Swell](https://developers.swell.is/backend-api/authentication) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get, subscriptions.list, subscriptions.get, shipments.list, shipments.get, returns.list, returns.get | — | declared |
| [Tally](https://developers.tally.so/api-reference/api-keys) | marketing | key | forms.list, forms.get, submissions.list, submissions.get | — | declared |
| [TaxJar](https://developers.taxjar.com/integrations/authentication/) | finance | key | customers.list, customers.get, customers.create, orders.list, orders.get, refunds.list, refunds.get, taxCategories.list | — | declared |
| [Teachable](https://docs.teachable.com/docs/authentication.md) | hr | key | users.list, users.get, courses.list, courses.get, enrollments.list | — | declared |
| [Teamleader Focus](https://developer.focus.teamleader.eu/docs/authentication) | crm | OAuth 2 | contacts.list, contacts.get, contacts.create, contacts.update, companies.list, deals.list | — | declared |
| [Teamtailor](https://docs.teamtailor.com/) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, jobApplications.list, stages.list, users.list | — | declared |
| [Thena](https://docs.thena.ai/api-reference/introduction) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, comments.list, comments.create, contacts.search | — | declared |
| [Thinkific](https://support.thinkific.dev/hc/en-us/articles/38357676036887-Authorization-using-API-Access-Token) | hr | OAuth 2, key | users.list, users.get, groups.list, courses.list, courses.get, enrollments.list | hmac | declared |
| [360Learning](https://360learning.readme.io/docs/authentication.md) | hr | token | users.list, users.get, groups.list, courses.list, courses.get, paths.list, enrollments.list | standard | declared |
| [TidyCal](https://tidycal.com/developer/docs) | calendar | key | bookingTypes.list, bookings.list, bookings.get, bookings.create | hmac | declared |
| [Tiendanube](https://nuvemshop.dev/en-US/api/authentication) | ecommerce | OAuth 2 | products.list, products.get, orders.list, orders.get, customers.list, customers.get | hmac | declared |
| [Tigris](https://www.tigrisdata.com/docs/api/s3/) | storage | key | objects.list, objects.get, objects.download | token | declared |
| [Timely](https://developer.timely.com/) | hr | OAuth 2 | users.list, projects.list, clients.list, hours.list, hours.get, hours.create | — | declared |
| [tl;dv](https://doc.tldv.io/index.html) | meetings | key | meetings.list, meetings.get, transcripts.get | — | declared |
| [Todoist](https://developer.todoist.com/api/v1/authorization.md) | tasks | OAuth 2, key | tasks.list, tasks.get, tasks.create, tasks.update, projects.list | hmac | declared |
| [Toggl Track](https://engineering.toggl.com/docs/track/authentication/) | hr | key | workspaces.list, users.list, projects.list, clients.list, timeEntries.list, timeEntries.get, timeEntries.create | hmac | declared |
| [Transloadit](https://transloadit.com/docs/api/authentication) | storage | OAuth 2, token | assets.list, assets.get, folders.list | — | declared |
| [Trello](https://developer.atlassian.com/cloud/trello/guides/rest-api/oauth-2-confidential-client-usage/) | tasks | OAuth 2, key | — | — | declared |
| [Trengo](https://developers.trengo.com/docs/rate-limiting) | support | key | tickets.list, tickets.get, tickets.create, messages.list, messages.create, contacts.list | — | declared |
| [TriNet](https://developers.zenefits.com/reference/auth) | hr | OAuth 2 | people.list, people.get, departments.list, locations.list, vacationRequests.list, vacationRequests.get, vacationTypes.list | hmac | declared |
| [Typeform](https://www.typeform.com/developers/get-started/applications/) | marketing | OAuth 2, key | forms.list, forms.get, responses.list | hmac | declared |
| [Typefully](https://typefully.com/docs/api) | marketing | key | socialSets.list, drafts.list, drafts.get, drafts.create, drafts.update | hmac | declared |
| [Unipile](https://developer.unipile.com/v2.0/docs/api-keys) | mail, calendar | key | — | — | declared |
| [Unthread](https://docs.unthread.io/docs/api-reference) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create | hmac | declared |
| [Userlike](https://docs.lime-connect.com/developers/api/json) | support | key | conversations.list, conversations.get, messages.list, contacts.list | — | declared |
| [Vendure](https://docs.vendure.io/current/framework/developer-guide/api-keys) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get | — | declared |
| [Vercel](https://vercel.com/docs/rest-api#authentication) | code | key | deployments.list, deployments.get, deployments.create, projects.list | hmac | declared |
| [Webex](https://developer.webex.com/docs/authentication) | meetings | OAuth 2 | meetings.list, meetings.get, recordings.list, meetings.create | hmac | declared |
| [Whereby](https://docs.whereby.com/getting-started/overview-of-whereby-embedded/initial-setup) | meetings | key | meetings.list, meetings.get, recordings.list, meetings.create | hmac | declared |
| [Wise](https://docs.wise.com/guides/developer/auth-and-security/personal-api-token) | finance | key | profiles.list, accounts.list | — | declared |
| [Wistia](https://docs.wistia.com/docs/authenticating-with-oauth2) | storage | OAuth 2, key | medias.list, medias.get, folders.list | hmac | declared |
| [Wix](https://dev.wix.com/docs/overview/auth-permissions/authentication-methods) | ecommerce | key | products.list, products.get, orders.search, orders.get, customers.list, customers.get | — | declared |
| [WooCommerce](https://developer.woocommerce.com/docs/apis/rest-api/authentication/) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get, reviews.list, reviews.get | hmac | declared |
| [Woodpecker](https://developers.woodpecker.co/docs/getting-started/authentication) | sales | key | campaigns.list, prospects.create, prospects.update, campaignProspects.create | — | declared |
| [Workable](https://workable.readme.io/reference/generate-an-access-token) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, candidates.create, stages.list, members.list | — | declared |
| [Workleap](https://docs.api.workleap.com/docs/getting-started.md) | hr | key | users.list, users.get, groups.list, goodVibes.list | — | declared |
| [Wrike](https://developers.wrike.com/docs/oauth-20-authorization) | tasks | OAuth 2 | tasks.list, tasks.get, tasks.create, tasks.update, folders.list | — | declared |
| [Xendit](https://docs.xendit.co/apidocs/quick-setup) | finance | key | customers.search, customers.get, customers.create, customers.update, transactions.list, transactions.get | token | declared |
| [Xero](https://developer.xero.com/documentation/guides/oauth2/auth-flow) | finance | OAuth 2 | contacts.list, contacts.get, contacts.create, contacts.update, invoices.list, invoices.get, invoices.create, accounts.list, items.list, taxRates.list | hmac | declared |
| [Yandex Disk](https://yandex.ru/dev/id/doc/en/codes/code-url) | storage | OAuth 2 | resources.list, resources.get, space.get | — | declared |
| [Yotpo](https://docs.yotpo.com/reference/yotpo-authentication) | ecommerce | token | products.list, products.get, orders.list, orders.get, customers.list | — | declared |
| [Zammad](https://docs.zammad.org/en/latest/api/intro.html) | support | key | tickets.list, tickets.search, tickets.get, tickets.create, tickets.update, articles.list, articles.create, users.list | hmac | declared |
| [Zendesk](https://developer.zendesk.com/api-reference/introduction/security-and-auth/) | support | OAuth 2, key | tickets.list, tickets.get, tickets.create, tickets.update, comments.list, users.list, users.search | hmac | declared |
| [Zernio](https://docs.zernio.com/quickstart) | marketing | OAuth 2, key | accounts.list, posts.list, posts.get, posts.create | hmac | declared |
| [Zettle](https://developer.zettle.com/docs/api/oauth/api-reference) | ecommerce | OAuth 2, token | purchases.list, purchases.get | — | declared |
| [Zoho Books](https://www.zoho.com/books/api/v3/oauth/) | finance | OAuth 2 | contacts.list, contacts.get, contacts.create, invoices.list, invoices.get, accounts.list, bills.list, bills.get, items.list, taxes.list | — | declared |
| [Zoho CRM](https://www.zoho.com/crm/developer/docs/api/v8/multi-dc.html) | crm | OAuth 2 | contacts.list, contacts.get, accounts.list, deals.list | — | declared |
| [Zoho Recruit](https://www.zoho.com/recruit/developer-guide/apiv2/multi-dc.html) | hr | OAuth 2 | candidates.list, candidates.get, jobOpenings.list, jobOpenings.get, users.list, stages.list | — | declared |
| [Zoho WorkDrive](https://www.zoho.com/workdrive/developer/docs/api/v1/oauth-authentication-overview.html) | storage | OAuth 2 | teamFolders.list, files.list, files.get, versions.list, folders.create | — | declared |
| [Zoom](https://developers.zoom.us/docs/internal-apps/s2s-oauth/) | meetings | token | — | — | declared |
| [ZoomInfo](https://docs.gtm.ai/docs/client-credentials-flow) | sales | token | contacts.search, contacts.get, companies.search, companies.get | — | declared |
| [Zulip](https://zulip.com/api/http-headers) | chat | key | channels.list, messages.list, messages.create, users.list | — | declared |
| [Zuora](https://developer.zuora.com/v1-api-reference/api/oauth/createtoken) | finance | token | accounts.list, accounts.get, accounts.create, accounts.update, invoices.list, invoices.get, invoices.create, payments.list, payments.get, subscriptions.list, subscriptions.get, products.list | — | declared |
