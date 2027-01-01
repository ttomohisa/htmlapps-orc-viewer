# Apache ORC regression fixtures

These repository-only synthetic test files are unmodified Apache ORC fixtures from commit `4dbfe28864d73a20c331ec59cc93249aed37dfef`:

- [Binary examples](https://github.com/apache/orc/tree/4dbfe28864d73a20c331ec59cc93249aed37dfef/examples): `TestOrcFile.testTimestamp.orc` (12 primitive-root timestamps), `TestOrcFile.test1.orc` (2 nested STRUCT records), `TestOrcFile.emptyFile.orc` (empty STRUCT schema), `decimal.orc` (6,000 decimal STRUCT records).
- [Independent expected data](https://github.com/apache/orc/tree/4dbfe28864d73a20c331ec59cc93249aed37dfef/examples/expected): the included timestamp and STRUCT `.jsn` files. Decimal checks use gold rows 1, 2, 100 and 101: -1000.50000, -999.60000, -901.10400, -900.10500. Gold records 1–100 are strictly increasing, so ascending/descending checks assert their independent source order and actual CSV boundary rows.
- `manifest.json` records binary SHA-256 hashes, verified by the tests.
- The original Apache `LICENSE` and `NOTICE` are included. Fixtures are not embedded in either distributed HTML variant.

The timestamp regression compares all 12 `root` values with the original gold strings, including nanoseconds and the two daylight-saving dates in rows 10 and 12. The stripe records `US/Pacific`. Its legacy footer bounds contain only milliseconds. Additional tests reuse the same streams with alternative or missing writer zones and as TIMESTAMP_INSTANT.

Non-STRUCT collection/null/logical-value tests isolate the real row adapter with decoded-value doubles. Genuine nested collection preservation is additionally checked through the Apache STRUCT fixture. Browser picker, download and clipboard behavior require separate browser QA.

## Locally generated regression file

`spatial-time.orc` is original test data, listed separately under `generated` in the manifest. It was written and read back with Apache ORC Java 2.3.1 (`org.apache.orc:orc-tools:2.3.1:uber`), ZLIB compression and the JVM time zone `America/Los_Angeles`. Running the tests requires no Java installation.

The columns are GEOMETRY, GEOGRAPHY, TIMESTAMP_INSTANT, TIMESTAMP and INT, in that order. Both point types use OGC:CRS84 with big-endian WKB from JTS. Both timestamp columns were set from the same instant. The local clock skips from 01:59:59 to 03:00:00 on March 14, 2021.

| shape | place | instant | local | id |
| --- | --- | --- | --- | --- |
| POINT (1 2) | POINT (1 2) | 2021-03-14T09:59:59.123456789Z | 2021-03-14 01:59:59.123456789 | 10 |
| null | POINT (2 3) | 2021-03-14T10:00:00.000000001Z | 2021-03-14 03:00:00.000000001 | 11 |
| POINT (3 4) | null | 2021-03-14T10:00:00.100000001Z | 2021-03-14 03:00:00.100000001 | 12 |
