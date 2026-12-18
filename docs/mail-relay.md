# Sending through a relay

A mail server on a home connection or a dynamic address can receive mail, but large providers refuse or file what it sends: such addresses are on lists like the Spamhaus PBL, and their reverse DNS names belong to the provider. A relay (smarthost) with a clean address sends for it. Receiving stays direct.

The relay is set on the admin page, under *Mail → Sending through a relay*: server, port, user name and password. The password is stored encrypted with `APP_KEY`, the page never shows it again. *Test* connects, checks the encryption and signs in; with an address it also sends a test message from your own mail address. The mail server picks a change up with the next message, no restart needed.

To keep it in the deployment instead, the same can be given as environment variables for the `mail` service; a relay set on the admin page wins over them:

| Variable | Meaning |
| --- | --- |
| `MAIL_RELAY_HOST` | The relay's host name. Empty means direct delivery to the recipients' mail exchangers. |
| `MAIL_RELAY_PORT` | 587 (STARTTLS, the default) or 465 (TLS from the start). |
| `MAIL_RELAY_USERNAME`, `MAIL_RELAY_PASSWORD` | The relay's SMTP login. Both or neither. |

With a relay every message to another domain goes to it, whatever the recipient. The connection is always encrypted and the relay's certificate must be valid for `MAIL_RELAY_HOST`; a relay without STARTTLS or with a wrong certificate gets neither the login nor the mail, and the mail waits in the queue and is tried again. a.cloud still signs every message with the domain's DKIM key, so the signature passes through the relay unchanged.

Keep SPF in step: the relay's servers must be allowed to send for the domain, next to your own (`include:` of the provider, see below). DMARC passes through the DKIM signature in any case.

## Amazon SES

1. Verify the domain in SES (region of your choice, for example `eu-central-1`). SES verifies it through its own DKIM records (Easy DKIM): add the three CNAME entries it lists. The message then carries both signatures, a.cloud's and SES's.
2. Create SMTP credentials under *SMTP settings*; they are not your AWS keys.
3. Leave the sandbox (a request to AWS) to send to any address.
4. Set:

```
MAIL_RELAY_HOST=email-smtp.eu-central-1.amazonaws.com
MAIL_RELAY_PORT=587
MAIL_RELAY_USERNAME=<SMTP user name>
MAIL_RELAY_PASSWORD=<SMTP password>
```

SPF: `v=spf1 mx include:amazonses.com -all`. SES charges per message sent (https://aws.amazon.com/ses/pricing/).

## Brevo

1. Add and authenticate the domain under *Senders, domains and dedicated IPs*.
2. Create an SMTP key under *SMTP & API*.
3. Set:

```
MAIL_RELAY_HOST=smtp-relay.brevo.com
MAIL_RELAY_PORT=587
MAIL_RELAY_USERNAME=<login shown next to the SMTP key>
MAIL_RELAY_PASSWORD=<SMTP key>
```

SPF: `v=spf1 mx include:spf.brevo.com -all`.

## A university or company relay

Many networks only let their own relay send to the internet. Set its name and port; leave the login empty when the relay accepts the server by its address.
