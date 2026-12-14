$towns = @('藕山镇','钱桥镇','会宫镇','钱铺镇','项铺镇','金社镇','白梅乡','陈瑶湖镇')
foreach ($name in $towns) {
    $q = [System.Uri]::EscapeDataString("$name 枞阳县")
    $url = "https://nominatim.openstreetmap.org/search?q=$q" + "&format=json&limit=1&accept-language=zh"
    Start-Sleep -Milliseconds 1200
    try {
        $r = Invoke-RestMethod -Uri $url -Headers @{'User-Agent'='ZongyangProject/1.0'} -TimeoutSec 10
        if ($r.Count -gt 0) {
            Write-Output "$name : lat=$($r[0].lat), lon=$($r[0].lon), type=$($r[0].type)"
        } else {
            Write-Output "$name : NOT_FOUND"
        }
    } catch {
        Write-Output "$name : ERROR $($_.Exception.Message)"
    }
}
