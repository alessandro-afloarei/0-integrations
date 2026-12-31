# Providers

Generated from `src/catalogue/` by `pnpm providers`. Declares 364 providers and 1999 operations (70 untyped).
Links to 20 typed modules appear beside catalogue operations. A `(since)` method [reads only what changed](modules/client.md#a-list-that-reads-only-what-changed).
In operation signatures, `integer` means a safe whole `number` in TypeScript.
All entries are declared from official provider docs (no live test-account replays yet; see [tiers](../ROADMAP.md#tiers)).

Webhook schemes: basic 9, ed25519 1, hmac 115, jwt 3, publicKey 4, standard 15, token 20.

| Provider | Categories | Sign-in | Operations | Webhook |
|---|---|---|---|---|
| [ActiveCampaign](providers/activecampaign.md) | marketing | key | lists.list, contacts.list, contacts.get, contacts.create, contacts.update, subscriptions.create, campaigns.list, campaigns.get | — |
| [Acuity Scheduling](providers/acuity.md) | calendar | OAuth 2, key | appointmentTypes.list, appointments.list, appointments.get, appointments.create | hmac |
| [Affinity](providers/affinity.md) | crm | key | persons.list, persons.get, persons.create, persons.update, companies.list, opportunities.list | — |
| [AfterShip](providers/aftership.md) | ecommerce | OAuth 2, key | trackings.list, trackings.get, couriers.list | hmac |
| [AgentMail](providers/agentmail.md) | mail | key | messages.list, messages.get, inboxes.list, drafts.create, messages.create | standard |
| [Agile CRM](providers/agilecrm.md) | crm | key | contacts.list, contacts.search, contacts.get, contacts.create, contacts.update, companies.list, deals.list | — |
| [Aircall](providers/aircall.md) | phone | key | calls.transcript, [typed module](modules/aircall.md) | — |
| [Airtable](providers/airtable.md) | tasks | OAuth 2, key | records.list, records.get, records.create, records.update, bases.list | hmac |
| [AlexisHR](providers/alexishr.md) | hr | key | employees.list, employees.get, departments.list, offices.list, leaves.list, leaves.get, leaveTypes.list | hmac |
| [Allegro](providers/allegro.md) | ecommerce | OAuth 2 | checkoutForms.list, checkoutForms.get, offers.list | — |
| [Amazon S3](providers/amazons3.md) | storage | key | objects.list, objects.get, objects.download | — |
| [Anrok](providers/anrok.md) | finance | key | customers.list, customers.get, customers.create, transactions.list, transactions.get, products.list, productTaxCategories.list | — |
| [api.video](providers/apivideo.md) | storage | key | videos.list, videos.get, videos.create | hmac |
| [Apollo](providers/apollo.md) | sales | key | [typed module](modules/apollo.md) | — |
| [Asana](providers/asana.md) | tasks | OAuth 2, key | tasks.list (since), tasks.get, tasks.create, tasks.update, projects.list | — |
| [Ashby](providers/ashby.md) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, applications.list, interviewPlans.list, interviewStages.list, users.list, notes.create | hmac |
| [Atlas](providers/atlas.md) | support | key | conversations.list, conversations.get, conversations.update, messages.list, messages.create, customers.list | — |
| [Attentive](providers/attentive.md) | marketing | OAuth 2, key | subscriptions.create, users.create, events.create | hmac |
| [Attio](providers/attio.md) | crm | OAuth 2, key | [typed module](modules/attio.md) | — |
| [Avalara AvaTax](providers/avalara.md) | finance | key | companies.list, customers.list, customers.get, transactions.list, transactions.get, items.list, taxCodes.list | — |
| [Avoma](providers/avoma.md) | meetings | key | meetings.list, meetings.get, transcriptions.get | hmac |
| [AWeber](providers/aweber.md) | marketing | OAuth 2 | lists.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, broadcasts.list, broadcasts.get | — |
| [Ayrshare](providers/ayrshare.md) | marketing | key | accounts.list, posts.list, posts.get, posts.create | — |
| [Azure DevOps](providers/azuredevops.md) | code | OAuth 2, key | repositories.list, repositories.get, pullRequests.list, pullRequests.get, pullRequests.create, projects.list | — |
| [Backblaze B2](providers/backblazeb2.md) | storage | key | objects.list, objects.get, objects.download | — |
| [BambooHR](providers/bamboohr.md) | hr | OAuth 2, key | employees.list, employees.get, timeOffRequests.list, timeOffRequests.get, timeOffRequests.create, timeOffTypes.list | — |
| [Baremetrics](providers/baremetrics.md) | finance | key | sources.list, customers.list, customers.get, customers.create, subscriptions.list, subscriptions.get, plans.list, charges.list, charges.get, refunds.list, refunds.get | — |
| [Better Stack](providers/betterstack.md) | monitoring | key | incidents.list, incidents.get, incidents.create, incidents.update, monitors.list | — |
| [BigCommerce](providers/bigcommerce.md) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get | token |
| [BILL](providers/bill.md) | finance | token | customers.list (since), customers.get, invoices.list (since), invoices.get, chartOfAccounts.list (since), bills.list (since), bills.get, items.list (since) | — |
| [Bitbucket](providers/bitbucket.md) | code | OAuth 2, key | repositories.list, repositories.get, pullRequests.list, pullRequests.get, pullRequests.create | hmac |
| [Bitly](providers/bitly.md) | marketing | OAuth 2, key | groups.list, bitlinks.list, bitlinks.get, bitlinks.create, bsds.list | — |
| [Bonusly](providers/bonusly.md) | hr | key | users.list, users.get, bonuses.list | — |
| [Box](providers/box.md) | storage | OAuth 2 | items.list, files.get, versions.list | hmac |
| [Braintree](providers/braintree.md) | finance | key | customers.search, customers.get, customers.create, customers.update, transactions.search, transactions.get, subscriptions.search, subscriptions.get, plans.list | — |
| [Brandfolder](providers/brandfolder.md) | storage | key | brandfolders.list, sections.list, sections.create, assets.list, assets.get | — |
| [Braze](providers/braze.md) | marketing | key | segments.list, users.search, users.create, campaigns.list, campaigns.get | — |
| [Breakcold](providers/breakcold.md) | crm | key | [typed module](modules/breakcold.md) | hmac |
| [Breezy HR](providers/breezyhr.md) | hr | key | companies.list, positions.list, positions.get, candidates.list, candidates.get, candidates.create, notes.create | hmac |
| [Brevo](providers/brevo.md) | mail | OAuth 2, key, token | emails.list, emails.get, domains.list, emails.create | token |
| [Brex](providers/brex.md) | finance | OAuth 2, key | accounts.list, accounts.get, transactions.list, cards.list, users.list, vendors.list, vendors.get, vendors.create | standard |
| [Buffer](providers/buffer.md) | marketing | OAuth 2, key | channels.list, posts.list, posts.get | — |
| [Buildkite](providers/buildkite.md) | code | key | builds.list, builds.get, builds.create, pipelines.list | hmac |
| [Bunny Storage](providers/bunnystorage.md) | storage | key | files.list, files.listRoot, files.download | — |
| [Bunny Stream](providers/bunnystream.md) | storage | key | videos.list, videos.get, collections.list, collections.create | hmac |
| [Buttondown](providers/buttondown.md) | marketing | key | tags.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, emails.list, emails.get, emails.create | hmac |
| [Bynder](providers/bynder.md) | storage | OAuth 2 | collections.list, assets.list, assets.get, assets.download | — |
| [Cafe24](providers/cafe24.md) | ecommerce | OAuth 2 | products.list, products.get, orders.list, orders.get, customers.list, customers.get | — |
| [Cal.com](providers/calcom.md) | calendar | key | eventTypes.list, bookings.list, bookings.get, bookings.create | hmac |
| [Calendly](providers/calendly.md) | calendar | OAuth 2, key | eventTypes.list, scheduledEvents.list, scheduledEvents.get, invitees.create | hmac |
| [Campaign Monitor](providers/campaignmonitor.md) | marketing | OAuth 2, key | lists.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, campaigns.list, campaigns.create | — |
| [Capsule](providers/capsule.md) | crm | OAuth 2, key | parties.list, parties.get, parties.create, parties.update, parties.search, opportunities.list | — |
| [Certn](providers/certn.md) | hr | key | cases.list, cases.get | hmac |
| [Chargebee](providers/chargebee.md) | finance | key | customers.list (since), customers.get, customers.create, invoices.list (since), invoices.get, transactions.list (since), transactions.get, subscriptions.list (since), subscriptions.get, items.list (since) | basic |
| [ChargeOver](providers/chargeover.md) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, transactions.list, transactions.get, subscriptions.list, subscriptions.get, items.list | token |
| [ChartMogul](providers/chartmogul.md) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, transactions.get, subscriptions.list, plans.list | — |
| [Chatwoot](providers/chatwoot.md) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, contacts.list | hmac |
| [Chatwork](providers/chatwork.md) | chat | OAuth 2, key | rooms.list, messages.list, messages.create, contacts.list | hmac |
| [Checkr](providers/checkr.md) | hr | OAuth 2, key | candidates.list, candidates.get | hmac |
| [Circleback](providers/circleback.md) | meetings | key | meetings.list, meetings.search, meetings.get, transcripts.get | hmac |
| [CircleCI](providers/circleci.md) | code | key | runs.list, runs.get, runs.create, projects.list | hmac |
| [Clay](providers/clay.md) | sales | key | raw requests | hmac |
| [ClickUp](providers/clickup.md) | tasks | OAuth 2, key | tasks.list, tasks.get, tasks.create, tasks.update, lists.list | hmac |
| [Clockify](providers/clockify.md) | hr | key | workspaces.list, users.list, projects.list, clients.list, timeEntries.list, timeEntries.get, timeEntries.create, timeOffRequests.list, timeOffPolicies.list, assignments.list | — |
| [Close](providers/close.md) | crm | OAuth 2, key | contacts.list, contacts.get, contacts.create, contacts.update, contacts.search, leads.list, opportunities.list, [typed module](modules/close.md) | hmac |
| [Cloudflare R2](providers/cloudflarer2.md) | storage | key | buckets.list, objects.list, objects.download | — |
| [Cloudinary](providers/cloudinary.md) | storage | key | resources.list, resources.get, folders.list, usage.get, folders.create | — |
| [Clover](providers/clover.md) | ecommerce | OAuth 2 | items.list, items.get, orders.list, orders.get, customers.list, customers.get | token |
| [Superhuman Docs (formerly Coda)](providers/coda.md) | docs | key | pages.list, pages.get, pages.create, pages.update, docs.list | — |
| [Cognism](providers/cognism.md) | sales | key | contacts.search, contacts.get, accounts.search, accounts.get | — |
| [commercetools](providers/commercetools.md) | ecommerce | token | products.list, products.get, orders.list, orders.get, customers.list, customers.get, inventory.list, reviews.list, reviews.get | — |
| [Confluence](providers/confluence.md) | docs | OAuth 2 | pages.list, pages.get, pages.create, pages.update, spaces.list | — |
| [Connecteam](providers/connecteam.md) | hr | key, token | users.list, timeClocks.list, timeActivities.list, timeOffRequests.list, policyTypes.list, schedulers.list, shifts.list | token |
| [Constant Contact](providers/constantcontact.md) | marketing | OAuth 2 | contactLists.list, contacts.list, contacts.get, contacts.create, emailCampaigns.list, emailCampaigns.get | — |
| [Couchdrop](providers/couchdrop.md) | storage | key | items.list, items.get, items.download | — |
| [Crisp](providers/crisp.md) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, people.list | — |
| [Cronofy](providers/cronofy.md) | calendar | OAuth 2 | calendars.list, events.list, events.create | hmac |
| [Culture Amp](providers/cultureamp.md) | hr | token | employees.list, employees.get, performanceCycles.list, managerReviews.list | — |
| [Customer.io](providers/customerio.md) | marketing | key | segments.list, customers.search, customers.get, newsletters.list, newsletters.get | hmac |
| [Customerly](providers/customerly.md) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, contacts.list | — |
| [Daily](providers/daily.md) | meetings | key | rooms.list, rooms.get, recordings.list, rooms.create, rooms.update | — |
| [Deel](providers/deel.md) | hr | OAuth 2, key | people.list, people.get, organizationStructures.list, locations.list, timeOffRequests.list, policies.list | hmac |
| [Demio](providers/demio.md) | meetings | key | events.list, events.get | — |
| [Deputy](providers/deputy.md) | hr | OAuth 2, key | employees.list, timesheets.list, timesheets.get, rosters.list, leaveRequests.list, leaveRequests.get, leaveRequests.create, leaveRules.list, locations.list | — |
| [DevRev](providers/devrev.md) | support | key | works.list, works.get, works.create, works.update, timelineEntries.list, timelineEntries.create, revUsers.list | — |
| [DigitalOcean Spaces](providers/digitaloceanspaces.md) | storage | key | objects.list, objects.get, objects.download | — |
| [Discord](providers/discord.md) | chat | key | raw requests | ed25519 |
| [Dixa](providers/dixa.md) | support | key | conversations.search, conversations.get, conversations.create, messages.list, messages.create, notes.create, endUsers.list | hmac |
| [Donorbox](providers/donorbox.md) | finance | key | donors.list, donations.list, plans.list | — |
| [Drift](providers/drift.md) | support | OAuth 2, key | conversations.list, conversations.get, conversations.create, messages.list, messages.create | token |
| [Dropbox](providers/dropbox.md) | storage | OAuth 2 | files.get, revisions.list, usage.get, folders.create, files.download | hmac |
| [Dub](providers/dub.md) | marketing | OAuth 2, key | links.list, links.get, links.create | hmac |
| [EasyPost](providers/easypost.md) | ecommerce | key | shipments.list, shipments.get, carrierAccounts.list | basic |
| [Easyship](providers/easyship.md) | ecommerce | OAuth 2, key | shipments.list, shipments.get, couriers.list | — |
| [Visma e-conomic](providers/economic.md) | finance | key | accounts.get, customers.get, invoices.get | — |
| [eDesk](providers/edesk.md) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, messages.list, messages.create, contacts.list, channels.list | — |
| [EmailOctopus](providers/emailoctopus.md) | marketing | key | lists.list, contacts.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get | hmac |
| [Employment Hero](providers/employmenthero.md) | hr | OAuth 2 | organisations.list, employees.list, employees.get, teams.list, workLocations.list, leaveRequests.list, leaveRequests.get, leaveCategories.list | — |
| [Encharge](providers/encharge.md) | marketing | key | segments.list, people.list, people.get, people.create | — |
| [Everhour](providers/everhour.md) | hr | OAuth 2, key | users.list, projects.list, clients.list, timeRecords.list, assignments.list, timeOffTypes.list | — |
| [Exa](providers/exa.md) | search | key | [typed module](modules/exa.md) | — |
| [Factorial](providers/factorial.md) | hr | OAuth 2, key | employees.list (since), employees.get, teams.list, locations.list, leaves.list, leaves.get, leaveTypes.list | token |
| [FastSpring](providers/fastspring.md) | finance | key | accounts.list, accounts.get, accounts.create, accounts.update, orders.list, orders.get, subscriptions.list, subscriptions.get, products.list, invoices.get | hmac |
| [Fathom](providers/fathom.md) | meetings | key | [typed module](modules/fathom.md) | — |
| [Fatture in Cloud](providers/fattureincloud.md) | finance | OAuth 2, key | clients.list, clients.get, clients.create, invoices.list, invoices.get, expenses.list, expenses.get, products.list, vatTypes.list | — |
| [Fellow](providers/fellow.md) | meetings | key | recordings.list, recordings.get | standard |
| [Figma](providers/figma.md) | design | OAuth 2, key | raw requests | — |
| [Files.com](providers/filescom.md) | storage | key | files.get, folders.create, files.download | — |
| [Firecrawl](providers/firecrawl.md) | search | OAuth 2, key | [typed module](modules/firecrawl.md) | — |
| [Fireflies](providers/fireflies.md) | meetings | key | user, [typed module](modules/fireflies.md) | hmac |
| [FirstPromoter](providers/firstpromoter.md) | marketing | key | campaigns.list, promoters.list, promoters.get, referrals.list, commissions.list, payouts.list | token |
| [Flodesk](providers/flodesk.md) | marketing | OAuth 2, key | segments.list, subscribers.list, subscribers.get, subscribers.create | — |
| [Flutterwave](providers/flutterwave.md) | finance | token | customers.list, customers.search, customers.get, customers.create, charges.list, charges.get, refunds.list, refunds.get, settlements.list, settlements.get | hmac |
| [folk](providers/folk.md) | crm | key | people.list, people.search, people.get, people.create, people.update, companies.list, deals.list | standard |
| [Formstack](providers/formstack.md) | marketing | key | forms.list, forms.get, submissions.list, submissions.get | — |
| [Fortnox](providers/fortnox.md) | finance | OAuth 2 | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, accounts.list, supplierInvoices.list, supplierInvoices.get, articles.list | — |
| [Frame.io](providers/frameio.md) | storage | OAuth 2 | accounts.list, projects.list, folders.list, folders.create, files.list, files.get, files.download | hmac |
| [FreeAgent](providers/freeagent.md) | finance | OAuth 2 | contacts.list, contacts.get, contacts.create, contacts.update, invoices.list, invoices.get, invoices.create, categories.list, bills.list, bills.get, priceListItems.list | — |
| [FreshBooks](providers/freshbooks.md) | finance | OAuth 2 | clients.list, clients.get, clients.create, invoices.list, invoices.get, invoices.create, bills.list, bills.get, items.list, taxes.list | — |
| [Freshchat](providers/freshchat.md) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, users.list, channels.list | publicKey |
| [Freshdesk](providers/freshdesk.md) | support | key | tickets.list, tickets.search, tickets.get, tickets.create, tickets.update, conversations.list, conversations.create, notes.create, contacts.list, contacts.search | — |
| [Freshsales](providers/freshsales.md) | crm | key | contacts.list, contacts.search, contacts.get, contacts.create, contacts.update, accounts.list, deals.list | — |
| [Freshservice](providers/freshservice.md) | support | key | tickets.list, tickets.search, tickets.get, tickets.create, tickets.update, conversations.list, conversations.create, notes.create, requesters.list | — |
| [Front](providers/front.md) | support, mail | OAuth 2, key | conversations.list, conversations.search, conversations.get, inboxes.list, drafts.create, messages.create, conversations.update, messages.list, replies.create, comments.create, contacts.list | hmac |
| [GetResponse](providers/getresponse.md) | marketing | OAuth 2, key | campaigns.list, contacts.list, contacts.get, contacts.create, contacts.update, newsletters.list, newsletters.get | — |
| [Gist](providers/gist.md) | support | OAuth 2, key | conversations.list, conversations.search, conversations.get, conversations.update, messages.list, messages.create, contacts.list | token |
| [GitBook](providers/gitbook.md) | docs | key | pages.list, pages.get, spaces.list | — |
| [GitHub](providers/github.md) | code | OAuth 2, key | [typed module](modules/github.md) | — |
| [GitLab](providers/gitlab.md) | code | OAuth 2, key | raw requests | standard |
| [Givebutter](providers/givebutter.md) | finance | key | contacts.list, contacts.get, contacts.create, transactions.list, transactions.get, plans.list, plans.get, payouts.list, payouts.get | — |
| [Gladly](providers/gladly.md) | support | key | conversations.list, conversations.get, conversations.update, conversationItems.list, replies.create, notes.create, customers.search, inboxes.list | basic |
| [GoCardless](providers/gocardless.md) | finance | OAuth 2, key | customers.list, customers.get, payments.list, payments.get, subscriptions.list, subscriptions.get, refunds.list, refunds.get, payouts.list, payouts.get | hmac |
| [Gong](providers/gong.md) | meetings | key | calls.list, calls.get, transcripts.list | — |
| [Google](providers/google.md) | mail, calendar | OAuth 2 | [typed module](modules/google.md) | token |
| [Google Cloud Storage](providers/googlecloudstorage.md) | storage | OAuth 2 | buckets.list, objects.list, objects.get, objects.download, objects.create | — |
| [Google Drive](providers/googledrive.md) | storage | OAuth 2 | files.get, revisions.list, quota.get, folders.create, files.create, files.download | — |
| [Google Meet](providers/googlemeet.md) | meetings | OAuth 2 | conferenceRecords.list, conferenceRecords.get, recordings.list | — |
| [GoTo Meeting](providers/gotomeeting.md) | meetings | OAuth 2 | meetings.list, meetings.get, meetings.create, meetings.update | — |
| [Grain](providers/grain.md) | meetings | OAuth 2, key | recordings.list, recordings.get, transcripts.get | — |
| [Granola](providers/granola.md) | meetings | key | [typed module](modules/granola.md) | — |
| [Greenhouse](providers/greenhouse.md) | hr | OAuth 2, token | jobs.list, candidates.list, applications.list, jobInterviewStages.list, users.list, notes.create | hmac |
| [Groove](providers/groove.md) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, messages.list, messages.create, customers.list | — |
| [Guru](providers/guru.md) | docs | key | cards.search, cards.get, cards.create, cards.update, collections.list | — |
| [Gusto](providers/gusto.md) | hr | OAuth 2 | employees.list, employees.get, departments.list, locations.list, timeOffRequests.list, timeOffPolicies.list | — |
| [HappyFox](providers/happyfox.md) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, notes.create, users.list | — |
| [Harvest](providers/harvest.md) | finance | OAuth 2, key | clients.list, clients.get, clients.create, clients.update, invoices.list, invoices.get, expenses.list, expenses.get | — |
| [HelpCrunch](providers/helpcrunch.md) | support | key | chats.list, chats.search, chats.get, chats.create, chats.update, messages.list, messages.create, applications.list, customers.list, customers.search | hmac |
| [Help Scout](providers/helpscout.md) | support, mail | OAuth 2 | conversations.list, conversations.get, inboxes.list, conversations.create, drafts.create, conversations.update, threads.list, threads.create, notes.create, customers.list (since) | hmac |
| [Help Scout Docs](providers/helpscoutdocs.md) | docs | key | articles.list, articles.search, articles.get, articles.create, articles.update, collections.list | — |
| [Helpwise](providers/helpwise.md) | support | key | conversations.list, conversations.get, contacts.list, contacts.search | — |
| [HiBob](providers/hibob.md) | hr | key | people.search, timeOffRequests.list, timeOffRequests.get, policyTypes.list | — |
| [Hiver](providers/hiver.md) | support | key | inboxes.list, conversations.list, conversations.get, conversations.update, notes.create | — |
| [Holded](providers/holded.md) | finance | key | contacts.list, contacts.get, contacts.create, contacts.update, invoices.list, invoices.get, accounts.list, purchases.list, purchases.get, products.list, taxes.list | hmac |
| [Homebase](providers/homebase.md) | hr | key | locations.list, employees.list, shifts.list, timecards.list, timecards.get | — |
| [Honeybadger](providers/honeybadger.md) | monitoring | key | faults.list, faults.get, faults.update, projects.list | token |
| [HubSpot](providers/hubspot.md) | crm | OAuth 2, key | [typed module](modules/hubspot.md) | hmac |
| [Hubstaff](providers/hubstaff.md) | hr | key | organizations.list, members.list, projects.list, clients.list, timeOffRequests.list, timeOffRequests.get, timeOffPolicies.list, attendanceShifts.list | hmac |
| [Humaans](providers/humaans.md) | hr | key | people.list, people.get, orgUnits.list, locations.list, timeAway.list, timeAway.get, timeAwayTypes.list | standard |
| [Hunter](providers/hunter.md) | sales | key | people.search, people.get, companies.search, companies.get | — |
| [ImageKit](providers/imagekit.md) | storage | key | files.list, files.get, versions.list, usage.get, folders.create | — |
| [imgix](providers/imgix.md) | storage | key | assets.list, assets.get | — |
| [incident.io](providers/incidentio.md) | monitoring | key | incidents.list, incidents.get, incidents.create, incidents.update, severities.list | — |
| [Insightly](providers/insightly.md) | crm | key | contacts.list, contacts.search, contacts.get, contacts.create, contacts.update, organisations.list, opportunities.list | — |
| [Instantly](providers/instantly.md) | sales | key | campaigns.list, leads.list, leads.get, leads.create, leads.update | — |
| [Intercom](providers/intercom.md) | support | OAuth 2, key | conversations.list, conversations.search, conversations.get, conversations.update, replies.create, contacts.list | hmac |
| [Invoice Ninja](providers/invoiceninja.md) | finance | key | clients.list, clients.get, clients.create, invoices.list, invoices.get, products.list, taxRates.list, expenses.list, expenses.get | — |
| [Iterable](providers/iterable.md) | marketing | key | lists.list, users.get, users.create, subscriptions.create, events.create, campaigns.list, campaigns.get, campaigns.create | token |
| [Jiminny](providers/jiminny.md) | meetings | key | activities.list, activities.get, transcriptions.get | — |
| [Jira](providers/jira.md) | tasks | OAuth 2 | raw requests | — |
| [Jira Service Management](providers/jiraservicemanagement.md) | support | OAuth 2 | requests.list, requests.get, comments.list | — |
| [Jotform](providers/jotform.md) | marketing | key | forms.list, forms.get, submissions.list, submissions.get | — |
| [JumpCloud](providers/jumpcloud.md) | hr | key | systemUsers.list, systemUsers.get, userGroups.list | — |
| [Justworks](providers/justworks.md) | hr | OAuth 2 | members.list, members.get, departments.list, timeOffRequests.list, timeOffPolicies.list | hmac |
| [Keap](providers/keap.md) | crm | key | contacts.list, contacts.get, contacts.create, companies.list, opportunities.list | — |
| [Kenjo](providers/kenjo.md) | hr | token | employees.list, employees.get, departments.list, offices.list, timeOffRequests.list, timeOffTypes.list | — |
| [Kit](providers/kit.md) | marketing | OAuth 2, key | tags.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, broadcasts.list, broadcasts.get | hmac |
| [Klaviyo](providers/klaviyo.md) | marketing | OAuth 2, key | profiles.list, profiles.get, profiles.create, profiles.update, lists.list, subscriptions.create, campaigns.list, campaigns.get, events.create | hmac |
| [Krisp](providers/krisp.md) | meetings | key | meetings.list, meetings.get | token |
| [Kustomer](providers/kustomer.md) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, notes.create, customers.list | hmac |
| [Kustomer (user)](providers/kustomeruser.md) | support | OAuth 2 | conversations.list, conversations.get, messages.list, customers.list | — |
| [Lago](providers/lago.md) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, payments.list, payments.get, subscriptions.list, subscriptions.get, plans.list | standard |
| [Lattice](providers/lattice.md) | hr | key | users.list, users.get, departments.list, reviewCycles.list, reviews.list, goals.list, goals.get, feedbacks.list | — |
| [Leadfeeder (formerly Dealfront)](providers/leadfeeder.md) | sales | key | contacts.search, contacts.get, companies.search, companies.get | — |
| [LeadIQ](providers/leadiq.md) | sales | key | people.search, people.get, companies.search, companies.get | — |
| [lemlist](providers/lemlist.md) | sales | key | campaigns.list, contacts.list, contacts.get, contacts.create, contacts.update, leads.create | — |
| [Lever](providers/lever.md) | hr | OAuth 2, key | opportunities.list (since), opportunities.get, postings.list, postings.get, stages.list, users.list, notes.create | — |
| [Lexware Office](providers/lexware.md) | finance | OAuth 2, key | contacts.list, contacts.get, contacts.create, invoices.list, invoices.get, invoices.create, accounts.list, bills.list, bills.get, items.list | publicKey |
| [Lightspeed Retail (X-Series)](providers/lightspeedx.md) | ecommerce | OAuth 2 | products.list, products.get, sales.list, sales.get, customers.list, customers.get, outlets.list | — |
| [LINE](providers/line.md) | chat | key | messages.create, followers.list | hmac |
| [Linear](providers/linear.md) | tasks | OAuth 2, key | issues.list, issues.get, issues.create, issues.update, teams.list | hmac |
| [Akamai Object Storage](providers/linodeobjects.md) | storage | OAuth 2, key | buckets.list, objects.list | — |
| [LiveAgent](providers/liveagent.md) | support | key | tickets.list, tickets.get, tickets.create, messages.list, contacts.list | — |
| [Loop Returns](providers/loopreturns.md) | ecommerce | key | returns.list, returns.get | hmac |
| [Loops](providers/loops.md) | marketing | key | lists.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get, campaigns.create, events.create | standard |
| [Loyverse](providers/loyverse.md) | ecommerce | OAuth 2, key | items.list (since), items.get, receipts.list (since), receipts.get, customers.list (since), customers.get, stores.list, inventoryLevels.list (since) | hmac |
| [Lusha](providers/lusha.md) | sales | key | [typed module](modules/lusha.md) | — |
| [Mailchimp](providers/mailchimp.md) | marketing | OAuth 2, key | lists.list, members.list, members.get, members.create, members.update, campaigns.list, campaigns.get, campaigns.create | hmac |
| [MailerLite](providers/mailerlite.md) | marketing | key | groups.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, campaigns.list, campaigns.get, campaigns.create | hmac |
| [Mailgun](providers/mailgun.md) | mail | key | domains.list, events.list, messages.get, messages.create | — |
| [Mailjet](providers/mailjet.md) | marketing, mail | key | messages.list, messages.get, dns.list, messages.create, contactLists.list, contacts.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get | basic |
| [Mattermost](providers/mattermost.md) | chat | OAuth 2, key | channels.list, posts.list, posts.create, users.list | — |
| [Maxio Advanced Billing](providers/maxio.md) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, invoices.create, subscriptions.list, subscriptions.get, products.list | hmac |
| [Medusa](providers/medusa.md) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get, locations.list, inventoryItems.list, returns.list, returns.get | — |
| [MeetGeek](providers/meetgeek.md) | meetings | key | meetings.list, meetings.get, transcripts.get | hmac |
| [Mercado Libre](providers/mercadolibre.md) | ecommerce | OAuth 2 | orders.search, orders.get, items.search, items.get | — |
| [Mercado Pago](providers/mercadopago.md) | finance | OAuth 2, key | customers.search, customers.get, customers.create, payments.search, payments.get, preapprovals.search, plans.search, preapprovals.get | — |
| [Mercury](providers/mercury.md) | finance | key | accounts.list, accounts.get, transactions.list, transactions.get, cards.list, users.list, vendors.list, vendors.get | hmac |
| [Metabase](providers/metabase.md) | analytics | token | raw requests | — |
| [Metabase (API key)](providers/metabasekey.md) | analytics | key | raw requests | — |
| [Microsoft](providers/microsoft.md) | mail, calendar | OAuth 2 | [typed module](modules/microsoft.md) | — |
| [Missive](providers/missive.md) | mail, support | key | conversations.list, conversations.get, sharedLabels.list, drafts.create, messages.create, conversations.update, messages.list, contacts.list | hmac |
| [Mollie](providers/mollie.md) | finance | OAuth 2, key | customers.list, customers.get, customers.create, salesInvoices.list, salesInvoices.get, salesInvoices.create, payments.list, payments.get, subscriptions.list, subscriptions.get | — |
| [monday.com](providers/monday.md) | tasks | OAuth 2, key | items.list, items.get, items.create, items.update, boards.list | — |
| [Moneybird](providers/moneybird.md) | finance | OAuth 2, key | contacts.list, contacts.get, contacts.create, contacts.update, salesInvoices.list, salesInvoices.get, salesInvoices.create, ledgerAccounts.list, purchaseInvoices.list, purchaseInvoices.get, products.list, taxRates.list | hmac |
| [Mux](providers/mux.md) | storage | key | assets.list, assets.get, assets.create, uploads.create | hmac |
| [Netlify](providers/netlify.md) | code | key | sites.list, builds.list, builds.get, builds.create | jwt |
| [Notion](providers/notion.md) | docs | OAuth 2, key | pages.markdown, [typed module](modules/notion.md) | — |
| [Nutshell](providers/nutshell.md) | crm | key | contacts.list, contacts.get, contacts.create, accounts.list, leads.list | — |
| [Nylas](providers/nylas.md) | mail, calendar | OAuth 2 | messages.list, messages.get, folders.list, drafts.create, messages.create, calendars.list, events.list, events.get, events.create, events.update | hmac |
| [Exact Officient](providers/officient.md) | hr | OAuth 2, key | people.list, teams.list, calendarRequests.list, calendarRequests.get, eventTypes.list | — |
| [Okta](providers/okta.md) | hr | OAuth 2, key | users.list, users.get, groups.list | token |
| [Omnisend](providers/omnisend.md) | marketing | key | segments.list, contacts.list, contacts.get, contacts.create, contacts.update, campaigns.list, campaigns.get, events.create | — |
| [OnceHub](providers/oncehub.md) | calendar | key | bookingCalendars.list, bookings.list, bookings.get, bookings.create | hmac |
| [OneDrive](providers/onedrive.md) | storage | OAuth 2 | drives.list, items.list, items.get, versions.list, items.download | — |
| [OneLogin](providers/onelogin.md) | hr | token | users.list, users.get, groups.list | — |
| [OneSignal](providers/onesignal.md) | marketing | key | segments.list, messages.list, messages.get, users.get, users.create, users.update, events.create | token |
| [Orb](providers/orb.md) | finance | key | customers.list, customers.get, customers.create, invoices.list, invoices.get, invoices.create, subscriptions.list, subscriptions.get, plans.list | hmac |
| [Ortto](providers/ortto.md) | marketing | key | audiences.list, people.list, people.create, subscriptions.create, events.create, campaigns.list | basic |
| [Outline](providers/outline.md) | docs | OAuth 2, key | documents.list, documents.get, documents.create, documents.update, collections.list | — |
| [Outreach](providers/outreach.md) | sales | OAuth 2 | sequences.list, prospects.list, prospects.get, prospects.create, prospects.update, sequenceStates.create | hmac |
| [Oyster HR](providers/oysterhr.md) | hr | token | engagements.list, engagements.get, departments.list, timeOffRequests.list, timeOffRequests.get | token |
| [Paddle](providers/paddle.md) | finance | key | customers.list, customers.get, customers.create, customers.update, transactions.list (since), transactions.get, subscriptions.list, subscriptions.get, products.list | hmac |
| [PagerDuty](providers/pagerduty.md) | monitoring | OAuth 2, key | incidents.list, incidents.get, incidents.create, incidents.update, services.list | hmac |
| [PartnerStack](providers/partnerstack.md) | marketing | key | groups.list, partnerships.list, partnerships.get, customers.list, rewards.list | — |
| [Patreon](providers/patreon.md) | finance | OAuth 2, key | campaigns.list, members.list, members.get | — |
| [Paychex](providers/paychex.md) | hr | token | companies.list, workers.list, workers.get, organizations.list, locations.list | — |
| [Payhawk](providers/payhawk.md) | finance | key | accounts.list, accounts.get, expenses.list, expenses.get, cards.list, users.list, suppliers.list, suppliers.get, suppliers.create | — |
| [PayPal](providers/paypal.md) | finance | token | invoices.list, invoices.get, invoices.create, transactions.list, subscriptions.list, subscriptions.get, products.list | — |
| [Pennylane](providers/pennylane.md) | finance | OAuth 2, key | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, invoices.create, accounts.list, bills.list, bills.get, items.list | hmac |
| [People Data Labs](providers/peopledatalabs.md) | sales | key | people.search, people.get, companies.search, companies.get | — |
| [Personio](providers/personio.md) | hr | token | persons.list, persons.get, orgUnits.list, workplaces.list, absencePeriods.list, absencePeriods.get, absenceTypes.list | hmac |
| [Pinpoint](providers/pinpoint.md) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, applications.list, hiringWorkflows.list, users.list | hmac |
| [Pipedrive](providers/pipedrive.md) | crm | OAuth 2, key | persons.list (since), persons.search, persons.get, persons.create, persons.update, organizations.list (since), deals.list (since), stages.list, activities.list (since), [typed module](modules/pipedrive.md) | basic |
| [Plain](providers/plain.md) | support | key | threads.list (since), threads.search, threads.get, timelineEntries.list, customers.list (since) | hmac |
| [Pleo](providers/pleo.md) | finance | OAuth 2 | accounts.list, transactions.list, transactions.get, users.list, vendors.list, vendors.get | — |
| [Polar](providers/polar.md) | finance | OAuth 2, key | customers.list, customers.get, customers.create, orders.list, orders.get, subscriptions.list, subscriptions.get, products.list | standard |
| [Postmark](providers/postmark.md) | mail | key | messages.list, messages.get, messages.create | basic |
| [Postscript](providers/postscript.md) | marketing | key | subscribers.list, subscribers.get | — |
| [PrestaShop Admin API](providers/prestashopadmin.md) | ecommerce | token | products.list, products.get, products.search | — |
| [Printify](providers/printify.md) | ecommerce | key | shops.list, products.list, products.get, orders.list, orders.get | hmac |
| [Pydio Cells](providers/pydio.md) | storage | OAuth 2 | files.get, files.list | — |
| [Pylon](providers/pylon.md) | support | key | issues.list, issues.search, issues.get, issues.create, issues.update, messages.list, messages.create, notes.create, contacts.list, contacts.search | hmac |
| [Qonto](providers/qonto.md) | finance | OAuth 2, key | accounts.list, accounts.get, transactions.list, transactions.get, cards.list, users.list, vendors.list, vendors.get | hmac |
| [QuickBooks Online](providers/quickbooks.md) | finance | OAuth 2 | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, accounts.list, bills.list, bills.get, items.list, taxRates.list | — |
| [Ramp](providers/ramp.md) | finance | OAuth 2, token | accounts.list, accounts.get, transactions.list, transactions.get, cards.list, users.list, vendors.list, vendors.get, vendors.create | hmac |
| [Razorpay](providers/razorpay.md) | finance | OAuth 2, key | customers.list, customers.get, invoices.list, invoices.get, payments.list, payments.get, subscriptions.list, subscriptions.get, plans.list | hmac |
| [Re:amaze](providers/reamaze.md) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create, contacts.list | — |
| [Rebrandly](providers/rebrandly.md) | marketing | key | workspaces.list, links.list, links.get, links.create, domains.list | — |
| [Recall.ai](providers/recallai.md) | meetings | key | recordings.list, recordings.get, transcripts.get | standard |
| [Recharge](providers/recharge.md) | ecommerce | key | customers.list, customers.get, orders.list, orders.get, subscriptions.list, subscriptions.get, products.list, products.get | hmac |
| [Recruitee](providers/recruitee.md) | hr | key | offers.list, offers.get, candidates.list, candidates.get, candidates.create, placements.list, stages.list | hmac |
| [Recurly](providers/recurly.md) | finance | key | accounts.list, accounts.get, accounts.create, invoices.list, invoices.get, transactions.list, transactions.get, subscriptions.list, subscriptions.get, plans.list | basic |
| [Remote](providers/remote.md) | hr | OAuth 2, key | employments.list, employments.get, companyDepartments.list, timeoff.list, timeoff.get, timeoffTypes.list | hmac |
| [Render](providers/render.md) | code | key | deploys.list, deploys.get, deploys.create, services.list | standard |
| [Reply.io](providers/replyio.md) | sales | key | sequences.list, contacts.list, contacts.get, contacts.create, contacts.update, contactLinks.create | — |
| [Resend](providers/resend.md) | mail | OAuth 2, key | emails.list, emails.get, domains.list, emails.create | standard |
| [RevenueCat](providers/revenuecat.md) | finance | OAuth 2 | customers.list, customers.get, subscriptions.list, subscriptions.get, invoices.list, products.list | hmac |
| [Rewardful](providers/rewardful.md) | marketing | key | campaigns.list, affiliates.list, affiliates.get, referrals.list, commissions.list, payouts.list | hmac |
| [RocketReach](providers/rocketreach.md) | sales | key | people.search, people.get, companies.search, companies.get | hmac |
| [Rollbar](providers/rollbar.md) | monitoring | key | items.list, items.get, items.update | — |
| [Sage Accounting](providers/sage.md) | finance | OAuth 2 | contacts.list, contacts.get, contacts.create, salesInvoices.list, salesInvoices.get, salesInvoices.create, ledgerAccounts.list, purchaseInvoices.list, purchaseInvoices.get, products.list, taxRates.list | — |
| [Saleor](providers/saleor.md) | ecommerce | key | products.list (since), products.get, orders.list (since), orders.get, customers.list (since), customers.get, warehouses.list | jwt |
| [Salesflare](providers/salesflare.md) | crm | key | contacts.list, contacts.get, contacts.create, contacts.update, accounts.list, opportunities.list | — |
| [Salesforce](providers/salesforce.md) | crm | OAuth 2 | query, objects.list, objects.describe, records.get, records.delete, contacts.create, contacts.update, accounts.create, accounts.update, opportunities.create, opportunities.update, [typed module](modules/salesforce.md) | — |
| [Salesforce Sandbox](providers/salesforcesandbox.md) | crm | OAuth 2 | query, objects.list, objects.describe, records.get, records.delete, contacts.create, contacts.update, accounts.create, accounts.update, opportunities.create, opportunities.update | — |
| [Salesloft](providers/salesloft.md) | sales | OAuth 2, key | cadences.list, people.list, people.get, people.create, people.update, cadenceMemberships.create | hmac |
| [SavvyCal](providers/savvycal.md) | calendar | OAuth 2, key | links.list, events.list, events.get, events.create | — |
| [Scaleway Object Storage](providers/scaleway.md) | storage | key | objects.list, objects.get, objects.download | — |
| [Seafile](providers/seafile.md) | storage | token | libraries.list, items.list, items.search, files.get, versions.list, usage.get, files.download, versions.download, folders.create | — |
| [Sendcloud](providers/sendcloud.md) | ecommerce | key, token | orders.list, orders.get, shipments.list, shipments.get | hmac |
| [Sender.net](providers/sender.md) | marketing | key | groups.list, subscribers.list, subscribers.get, subscribers.create, subscribers.update, campaigns.list, campaigns.get | hmac |
| [Twilio SendGrid](providers/sendgrid.md) | mail, marketing | key | messages.search, messages.get, domains.list, emails.create, lists.list, contacts.search, contacts.get, contacts.create, singleSends.list, singleSends.get | — |
| [Sentry](providers/sentry.md) | monitoring | key | issues.list, issues.get, issues.update, projects.list | hmac |
| [SerpApi](providers/serpapi.md) | search | key | raw requests | — |
| [sevdesk](providers/sevdesk.md) | finance | key | contacts.list, contacts.get, contacts.create, invoices.list, invoices.get, accounts.list, vouchers.list, vouchers.get, parts.list | — |
| [7shifts](providers/sevenshifts.md) | hr | key | companies.list, users.list (since), timePunches.list (since), timePunches.get, shifts.list (since), timeOff.list, timeOff.get | — |
| [ShipBob](providers/shipbob.md) | ecommerce | OAuth 2, key | orders.list, orders.get, products.list, products.get, inventory.list, locations.list, returns.list, returns.get | standard |
| [ShipStation API (ShipEngine)](providers/shipengine.md) | ecommerce | key | shipments.list, shipments.get, carriers.list, warehouses.list | publicKey |
| [Shippo](providers/shippo.md) | ecommerce | OAuth 2, key | orders.list, orders.get, shipments.list, shipments.get, carrierAccounts.list | hmac |
| [ShipStation](providers/shipstation.md) | ecommerce | key | shipments.list, shipments.get, carriers.list, warehouses.list, inventory.list, products.list, products.get | publicKey |
| [Shopify](providers/shopify.md) | ecommerce | OAuth 2, key | products.list (since), products.get, orders.list (since), orders.get, customers.list (since), customers.get | hmac |
| [Shortcut](providers/shortcut.md) | tasks | key | stories.search, stories.get, stories.create, stories.update, workflows.list | hmac |
| [Short.io](providers/shortio.md) | marketing | key | domains.list, links.list, links.get, links.create | — |
| [SimpleTexting](providers/simpletexting.md) | marketing | key | contactLists.list, contacts.list, contacts.get, campaigns.list, campaigns.get | hmac |
| [Skio](providers/skio.md) | ecommerce | key | subscriptions.list, subscriptions.get, orders.list, orders.get, customers.list, products.list, products.get | — |
| [Slack](providers/slack.md) | chat | OAuth 2 | conversations.list, chat.postMessage, [typed module](modules/slack.md) | hmac |
| [Slite](providers/slite.md) | docs | key | notes.list, notes.get, notes.create, notes.update | — |
| [Smartlead](providers/smartlead.md) | sales | key | raw requests | standard |
| [SmartRecruiters](providers/smartrecruiters.md) | hr | key, token | candidates.list, candidates.get, jobs.list, jobs.get, hiringProcesses.list, users.list | token |
| [Smartsheet](providers/smartsheet.md) | tasks | key | rows.list, rows.get, rows.create, rows.update, sheets.list | — |
| [Snov.io](providers/snovio.md) | sales | token | campaigns.list, lists.list, prospects.list, prospects.get, prospects.create, people.get | — |
| [SparkPost](providers/sparkpost.md) | mail | key | sendingDomains.list, transmissions.create | basic |
| [Spendesk](providers/spendesk.md) | finance | OAuth 2, token | users.list, suppliers.list, suppliers.get | — |
| [Sprout Social](providers/sproutsocial.md) | marketing | key, token | profiles.list, publishingPosts.get, publishingPosts.create | — |
| [Square](providers/square.md) | finance, ecommerce | OAuth 2, key | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, payments.list (since), payments.get, subscriptions.search, subscriptions.get, items.list, orders.search (since), orders.get, locations.list, inventoryCounts.list (since) | hmac |
| [Squarespace](providers/squarespace.md) | ecommerce | OAuth 2, key | products.list, products.get, orders.list, orders.get, customers.list, customers.get | hmac |
| [Streak](providers/streak.md) | crm | key | contacts.search, contacts.get, contacts.create, contacts.update, boxes.list, pipelines.list, teams.list | token |
| [Stripe](providers/stripe.md) | finance | key | customers.list, customers.get, customers.create, customers.update, invoices.list, invoices.get, invoices.create, charges.list, charges.get, subscriptions.list, subscriptions.get, products.list | hmac |
| [SumUp](providers/sumup.md) | ecommerce | OAuth 2, key | memberships.list, transactions.list, transactions.get | — |
| [Supabase Storage](providers/supabasestorage.md) | storage | key | buckets.list, buckets.create, objects.list, objects.create, objects.download | — |
| [SurveyMonkey](providers/surveymonkey.md) | marketing | OAuth 2 | surveys.list, surveys.get, responses.list, responses.get | hmac |
| [Swell](providers/swell.md) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get, subscriptions.list, subscriptions.get, shipments.list, shipments.get, returns.list, returns.get | — |
| [Tally](providers/tally.md) | marketing | key | forms.list, forms.get, submissions.list, submissions.get | — |
| [TaxJar](providers/taxjar.md) | finance | key | customers.list, customers.get, customers.create, orders.list, orders.get, refunds.list, refunds.get, taxCategories.list | — |
| [Teachable](providers/teachable.md) | hr | key | users.list, users.get, courses.list, courses.get, enrollments.list | — |
| [Teamleader Focus](providers/teamleader.md) | crm | OAuth 2 | contacts.list, contacts.get, contacts.create, contacts.update, companies.list, deals.list | — |
| [Teamtailor](providers/teamtailor.md) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, jobApplications.list, stages.list, users.list | — |
| [Thena](providers/thena.md) | support | key | tickets.list, tickets.get, tickets.create, tickets.update, comments.list, comments.create, contacts.search | — |
| [Thinkific](providers/thinkific.md) | hr | OAuth 2, key | users.list, users.get, groups.list, courses.list, courses.get, enrollments.list | hmac |
| [360Learning](providers/threesixtylearning.md) | hr | token | users.list, users.get, groups.list, courses.list, courses.get, paths.list, enrollments.list | standard |
| [TidyCal](providers/tidycal.md) | calendar | key | bookingTypes.list, bookings.list, bookings.get, bookings.create | hmac |
| [Tiendanube](providers/tiendanube.md) | ecommerce | OAuth 2 | products.list, products.get, orders.list, orders.get, customers.list, customers.get | hmac |
| [Tigris](providers/tigris.md) | storage | key | objects.list, objects.get, objects.download | token |
| [Timely](providers/timely.md) | hr | OAuth 2 | users.list, projects.list, clients.list, hours.list, hours.get, hours.create | — |
| [tl;dv](providers/tldv.md) | meetings | key | meetings.list, meetings.get, transcripts.get | — |
| [Todoist](providers/todoist.md) | tasks | OAuth 2, key | tasks.list, tasks.get, tasks.create, tasks.update, projects.list | hmac |
| [Toggl Track](providers/toggl.md) | hr | key | workspaces.list, users.list, projects.list, clients.list, timeEntries.list, timeEntries.get, timeEntries.create | hmac |
| [Transloadit](providers/transloadit.md) | storage | OAuth 2, token | assets.list, assets.get, folders.list | — |
| [Trello](providers/trello.md) | tasks | OAuth 2, key | raw requests | — |
| [Trengo](providers/trengo.md) | support | key | tickets.list, tickets.get, tickets.create, messages.list, messages.create, contacts.list | — |
| [TriNet](providers/trinet.md) | hr | OAuth 2 | people.list, people.get, departments.list, locations.list, vacationRequests.list, vacationRequests.get, vacationTypes.list | hmac |
| [Typeform](providers/typeform.md) | marketing | OAuth 2, key | forms.list, forms.get, responses.list | hmac |
| [Typefully](providers/typefully.md) | marketing | key | socialSets.list, drafts.list, drafts.get, drafts.create, drafts.update | hmac |
| [Unipile](providers/unipile.md) | mail, calendar | key | [typed module](modules/unipile.md) | — |
| [Unthread](providers/unthread.md) | support | key | conversations.list, conversations.get, conversations.create, conversations.update, messages.list, messages.create | hmac |
| [Userlike](providers/userlike.md) | support | key | conversations.list, conversations.get, messages.list, contacts.list | — |
| [Vendure](providers/vendure.md) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get | — |
| [Vercel](providers/vercel.md) | code | key | deployments.list, deployments.get, deployments.create, projects.list | hmac |
| [Webex](providers/webex.md) | meetings | OAuth 2 | meetings.list, meetings.get, recordings.list, meetings.create | hmac |
| [Whereby](providers/whereby.md) | meetings | key | meetings.list, meetings.get, recordings.list, meetings.create | hmac |
| [Wise](providers/wise.md) | finance | key | profiles.list, accounts.list | — |
| [Wistia](providers/wistia.md) | storage | OAuth 2, key | medias.list, medias.get, folders.list | hmac |
| [Wix](providers/wix.md) | ecommerce | key | products.list, products.get, orders.search (since), orders.get, customers.list, customers.get | jwt |
| [WooCommerce](providers/woocommerce.md) | ecommerce | key | products.list, products.get, orders.list, orders.get, customers.list, customers.get, reviews.list, reviews.get | hmac |
| [Woodpecker](providers/woodpecker.md) | sales | key | campaigns.list, prospects.create, prospects.update, campaignProspects.create | — |
| [Workable](providers/workable.md) | hr | key | jobs.list, jobs.get, candidates.list, candidates.get, candidates.create, stages.list, members.list | — |
| [Workleap](providers/workleap.md) | hr | key | users.list, users.get, groups.list, goodVibes.list | — |
| [Wrike](providers/wrike.md) | tasks | OAuth 2 | tasks.list, tasks.get, tasks.create, tasks.update, folders.list | — |
| [Xendit](providers/xendit.md) | finance | key | customers.search, customers.get, customers.create, customers.update, transactions.list, transactions.get | token |
| [Xero](providers/xero.md) | finance | OAuth 2 | contacts.list, contacts.get, contacts.create, contacts.update, invoices.list, invoices.get, invoices.create, accounts.list, items.list, taxRates.list | hmac |
| [Yandex Disk](providers/yandexdisk.md) | storage | OAuth 2 | resources.list, resources.get, space.get | — |
| [Yotpo](providers/yotpo.md) | ecommerce | token | products.list, products.get, orders.list, orders.get, customers.list | — |
| [Zammad](providers/zammad.md) | support | key | tickets.list, tickets.search, tickets.get, tickets.create, tickets.update, articles.list, articles.create, users.list | hmac |
| [Zendesk](providers/zendesk.md) | support | OAuth 2, key | tickets.list, tickets.get, tickets.create, tickets.update, comments.list, users.list, users.search | hmac |
| [Zernio](providers/zernio.md) | marketing | OAuth 2, key | accounts.list, posts.list, posts.get, posts.create | hmac |
| [Zettle](providers/zettle.md) | ecommerce | OAuth 2, token | purchases.list, purchases.get | — |
| [Zoho Books](providers/zohobooks.md) | finance | OAuth 2 | contacts.list, contacts.get, contacts.create, invoices.list, invoices.get, accounts.list, bills.list, bills.get, items.list, taxes.list | — |
| [Zoho CRM](providers/zohocrm.md) | crm | OAuth 2 | contacts.list, contacts.get, accounts.list, deals.list | — |
| [Zoho Recruit](providers/zohorecruit.md) | hr | OAuth 2 | candidates.list, candidates.get, jobOpenings.list, jobOpenings.get, users.list, stages.list | — |
| [Zoho WorkDrive](providers/zohoworkdrive.md) | storage | OAuth 2 | teamFolders.list, files.list, files.get, versions.list, folders.create | — |
| [Zoom](providers/zoom.md) | meetings | OAuth 2, token | meetings.list, meetings.get, recordings.list, meetings.create, meetings.update, meetings.delete | hmac |
| [ZoomInfo](providers/zoominfo.md) | sales | token | contacts.search, contacts.get, companies.search, companies.get | — |
| [Zulip](providers/zulip.md) | chat | key | channels.list, messages.list, messages.create, users.list | — |
| [Zuora](providers/zuora.md) | finance | token | accounts.list (since), accounts.get, accounts.create, accounts.update, invoices.list (since), invoices.get, invoices.create, payments.list (since), payments.get, subscriptions.list (since), subscriptions.get, products.list (since) | — |
