# data/

`common-passwords.txt.gz`: the NCSC "100k most used passwords" list (from SecLists,
`Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt`, MIT licence),
lower-cased, printable ASCII only, 6 to 64 characters, sorted and de-duplicated
(~92k entries). New passwords that match it, or whose core matches it once leading
and trailing digits and symbols are stripped, are refused. See `src/lib/password-policy.ts`.
