$query = @"
[out:json][timeout:30];
area["name"="枞阳县"]->.a;
(
  node["place"="town"](area.a);
  node["place"="village"](area.a);
);
out body;
"@
$encoded = [System.Uri]::EscapeDataString($query)
$url = "https://overpass-api.de/api/interpreter?data=$encoded"
try {
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30
    $response.Content | Out-File -FilePath "overpass_towns.json" -Encoding UTF8
    Write-Output "SUCCESS: saved to overpass_towns.json"
} catch {
    Write-Output "ERROR: $($_.Exception.Message)"
}
