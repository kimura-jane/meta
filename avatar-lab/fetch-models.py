"""Build-only import of two pinned Rocketbox GLBs. No runtime third-party requests."""
import hashlib, json, pathlib, struct, urllib.request
ROOT=pathlib.Path(__file__).resolve().parent
SOURCE="https://raw.githubusercontent.com/memoriesrohit/avatar-studio/2fd9ec82fbe1613d40ae38aadcca3f410725f740/models/"
FILES={"ethan_casual.glb":("c91c29eb512d6b459547432de81937d42ef1132c",13101540),
       "mei_casual.glb":("47230652f59a875e5c8e4113a2dcbc8a0c8b9cef",13817888)}
out=ROOT/"models";out.mkdir(exist_ok=True)
for name,(sha,size) in FILES.items():
    with urllib.request.urlopen(SOURCE+name,timeout=60) as r:
        data=r.read(size+1)
    assert len(data)==size, name
    assert hashlib.sha1(f"blob {size}".encode()+bytes([0])+data).hexdigest()==sha, name
    magic,version,length=struct.unpack_from("<4sII",data)
    assert magic==b"glTF" and version==2 and length==size, name
    json_length,chunk=struct.unpack_from("<II",data,12)
    assert chunk==0x4E4F534A
    doc=json.loads(data[20:20+json_length])
    assert doc.get("skins") and doc.get("animations"),name
    assert all("uri" not in b or b["uri"].startswith("data:") for b in doc.get("buffers",[])), name
    assert all("uri" not in b or b["uri"].startswith("data:") for b in doc.get("images",[])), name
    (out/name).write_bytes(data)
    print(name,len(data),len(doc["skins"]),"skins",len(doc["animations"]),"animations")
