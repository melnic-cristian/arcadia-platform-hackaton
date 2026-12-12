# Fan API: where the code differs from the spec

Written by the backend session.

- **Extra fields.** `FanEventDetail.feeLei`; `FanTicket.position` ("Ticket 1 of 2"); `GET /fan/tickets/:id` returns
  `FanTicketDetail` = ticket + `event`, `qr` (ticket id + short signature) and `holder`; `FanOffer` adds `open`,
  `loyaltyBonus` and `ticketTypes` (prices with the offer applied) so the claim sheet needs one call;
  `FanArtistProfile.bio`.
- **Add-ons are per order**, not per ticket (one line per add-on, as in the seed).
- **Offers and prices.** A `bundle` offer adds the after-party at 0 lei ("Included"). A `discount` offer takes its
  percentage off the tickets line. `early_access` and `perk` do not change the price. An offer with a ticket type can
  only be claimed for that type.
- **Offer cap** counts the orders visible so far (the simulated buyers arrive over time), so the demo fan is never
  locked out by simulated orders that have not "happened" yet. Seats always count every order.
- **Points**: +20 for an order with an add-on (an included after-party counts) plus the offer's bonus. Each grant is a
  row in `loyalty_ledger` (migration 030); demo reset subtracts them.
- **Opening an inbox item** from a campaign counts as an open in that campaign's results.
- **Unfollowing a seeded follow** is remembered in `follow_removals` so demo reset can put it back.
- **Moments** on Home is `null` until the footage module plugs in its counter (`fan/moments.ts`).
- "Upcoming" means the show starts after the frozen demo time. There are no past ticketed events in the seed, so
  `GET /fan/tickets?scope=past` is empty.
- The manager account can use every Fan route (test sends land in its inbox).
