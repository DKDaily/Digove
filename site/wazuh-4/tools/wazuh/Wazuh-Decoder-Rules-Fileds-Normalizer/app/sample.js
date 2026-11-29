const sampleData = {
    decoder: `<!-- Sample SSH Failed Login Decoder -->
<decoder name="ssh-failed-login">
  <parent>sshd</parent>
  <prematch>Failed password for</prematch>
  <regex>Failed password for (\S+) from (\S+) port (\d+)</regex>
  <order>user, srcip, srcport</order>
</decoder>`,

    rule: `<!-- Sample SSH Failed Login Rule with Fields -->
<rule id="5716" level="5">
  <if_sid>5715</if_sid>
  <match>Failed password for $user from $srcip port $srcport</match>
  <regex>session closed for user $user by \(uid=\d+\)</regex>
  <description>SSHD authentication failed for user $user from $srcip:$srcport</description>
  <field name="user">$user</field>
  <field name="srcip">$srcip</field>
  <field name="srcport">$srcport</field>
  <field name="action">authentication_failure</field>
</rule>`
};