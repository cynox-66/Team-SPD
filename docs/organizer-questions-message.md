# Draft message for organizers (Aadi to send)

Hi organizers — Team SPD is building PS-04 ("Before It Breaks"). While implementing the scoring rules from the workbook's `Rules` sheet, we found four places where the pack is silent and different readings change the output. Could you clarify these so we align with the intended evaluation?

1. **R2 (`Schema incompatible`)**: Which contract type or types (`API`, `Data`, `Event`, `Auth`) should `Schema incompatible` match on the first hop? (5 of the 36 practice changes use `Schema incompatible`; depending on the answer, the count of empty-downstream practice changes ranges from 19 to 23.)
2. **R5 (`Degraded` vs `Uncertain` ranking)**: When multiple paths reach the same service, is `Degraded` ranked stronger or weaker than `Uncertain`? (4 practice changes and 14 affected-service labels differ depending on this order.)
3. **R5 (Root service in affected output)**: Should the expected affected-service list include the changed service itself (which R5 labels `High`), or only downstream consumers?
4. **Output serialization format**: Rules R4 and R5 define the risk labels, and the challenge book mentions comparing predicted `(component, risk)` pairs, without specifying a file format or column schema. Is there an expected JSON/CSV schema or filename for batch pair predictions?

Thank you!
