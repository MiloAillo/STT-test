import chromadb
import csv

### data opening
id_array = []
document_array = []
metadata_array = []

with open('./data/qa.csv', mode='r', newline='', encoding='utf-8') as file:
    reader = csv.reader(file)
    
    next(reader)
    
    for index, row in enumerate(reader):
        id_array.append(str(index))
        document_array.append(row[0])
        metadata_array.append({"answer": row[1]})
        
### chroma db 
client = chromadb.PersistentClient("./db")
# client.delete_collection("vectra")

collection = client.get_or_create_collection("vectra")

collection.add(
    documents=document_array,
    metadatas=metadata_array,
    ids=id_array
)

#### test query

result = collection.query(
    query_texts=["is there any war books in here that i can study?"],
    n_results=10
)

print(result['documents'])
print(result['metadatas'])
