<?php
declare(strict_types=1);

use Relink\Resolver\Adapters\SqliteL2Repository;
use Relink\Resolver\Adapters\SqliteMigrator;
use Relink\Resolver\Adapters\SqliteResolverRepository;
use Relink\Resolver\Domain\AnchorUuid;
use Relink\Resolver\Domain\DescriptionLocation;
use Relink\Resolver\Domain\LifecycleState;
use Relink\Resolver\Domain\ResolverRecord;
use Relink\Resolver\Domain\L2\Base64Url;
use Relink\Resolver\Domain\L2\JcsCanonicalizer;
use Relink\Resolver\Domain\L2\KeyId;
use Relink\Resolver\Domain\L2\Record;
use Relink\Resolver\Domain\L2\StatementPayload;
use Relink\Resolver\Domain\L2\TrustAnchorBinding;

// CI-only fixture. A new isolated database is mandatory; never modifies a pre-existing DB.
if (PHP_SAPI !== 'cli' || getenv('GITHUB_ACTIONS') !== 'true' || $argc !== 3) {
    throw new RuntimeException('CI-only fixture requires Resolver checkout and new DB path');
}
require $argv[1] . '/bootstrap.php';
$db = $argv[2];
$file = fopen($db, 'x');
if ($file === false) {
    throw new RuntimeException('Use a new database');
}
fclose($file);
SqliteMigrator::migrate($db);
$anchor = '550e8400-e29b-41d4-a716-446655440099';
$entity = 'urn:relink:reference-lab:ci-l2-preview';
// Identifier only: no live description or device Capability is bound to this CI Anchor.
$location = 'https://lab.relink.test/ci-only/l2-description';
$epoch = 'ci-epoch-0';
$now = time();
$expires = $now + 900;
$pair = sodium_crypto_sign_keypair();
$secret = sodium_crypto_sign_secretkey($pair);
$publicRaw = sodium_crypto_sign_publickey($pair);
$public = Base64Url::encode($publicRaw);
$keyId = KeyId::compute($publicRaw);
$shared = [
    'l2Version' => '0.1', 'anchorId' => $anchor, 'entityId' => $entity, 'algorithm' => 'ed25519',
    'issuedAt' => $now, 'expiresAt' => $expires, 'epochId' => $epoch,
];
$authority = JcsCanonicalizer::canonicalize($shared + [
    'statementType' => 'authority', 'recordGeneration' => 0, 'signerKeyId' => $keyId,
    'prevRecordDigest' => null, 'statementFloor' => 0, 'keys' => [[
        'keyId' => $keyId, 'publicKey' => $public, 'algorithm' => 'ed25519',
        'validFrom' => $now, 'validUntil' => $expires, 'status' => 'current',
    ]],
]);
$statement = JcsCanonicalizer::canonicalize($shared + [
    'statementType' => 'resolution', 'keyId' => $keyId, 'generation' => 1,
    'descriptionLocation' => $location, 'lifecycleStatus' => 'active',
]);
$wire = static fn(string $body): string => '{"payload":' . $body . ',"signature":"'
    . Base64Url::encode(sodium_crypto_sign_detached($body, $secret)) . '"}';
$recordWire = $wire($authority);
$statementWire = $wire($statement);
unset($wire);
sodium_memzero($secret);
sodium_memzero($pair);
(new SqliteResolverRepository($db))->insert(new ResolverRecord(
    new AnchorUuid($anchor), LifecycleState::ACTIVE, new DescriptionLocation($location), $entity,
    null, null, null, 1,
));
$l2 = new SqliteL2Repository($db);
$l2->storeBinding(TrustAnchorBinding::fromPolicyChannel($anchor, $entity, $keyId, $public, 'ed25519', $epoch, 0));
$l2->appendRecord(Record::fromWire($recordWire), $recordWire);
$l2->appendStatement(StatementPayload::fromWire($statementWire), $statementWire);
echo json_encode([
    'resolverService' => 'https://resolver.relink.test/relink',
    'maxAuthorityAgeSeconds' => 600,
    'trustAnchorBinding' => [
        'anchorId' => $anchor, 'entityId' => $entity, 'initialAlgorithm' => 'ed25519',
        'initialPublicKey' => $public, 'initialKeyId' => $keyId, 'initialEpochId' => $epoch,
        'initialStatementFloor' => 0, 'initialEpochStart' => $now,
        'minimumRecord' => ['generation' => 0, 'payloadSha256' => hash('sha256', $authority)],
    ],
], JSON_THROW_ON_ERROR) . PHP_EOL;
