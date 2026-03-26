import chromadb
from chromadb.utils import embedding_functions
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "chroma_db")
COLLECTION_NAME = "medical_encyclopedia"

def init_medical_encyclopedia():
    print(f"Initializing ChromaDB at {DB_PATH}...")
    
    # We use the default SentenceTransformer model for local embedding
    client = chromadb.PersistentClient(path=DB_PATH)
    
    # delete if exists for a fresh start
    try:
        client.delete_collection(name=COLLECTION_NAME)
    except:
        pass
        
    collection = client.create_collection(
        name=COLLECTION_NAME,
        embedding_function=embedding_functions.DefaultEmbeddingFunction()
    )
    
    # A small dummy medical encyclopedia covering some conditions
    medical_data = [
        {"id": "doc1", "text": "Malaria is a mosquito-borne infectious disease. Symptoms include fever, tiredness, vomiting, and headaches. It is preventable and curable. Use mosquito nets and antimalarial drugs."},
        {"id": "doc2", "text": "Dengue is a viral infection transmitted by mosquitoes. Symptoms are high fever, severe headache, muscle and joint pains, and rash. There is no specific treatment. Stay hydrated and use pain relievers."},
        {"id": "doc3", "text": "Diabetes Mellitus is a metabolic disease that causes high blood sugar. Symptoms include increased thirst, frequent urination, and unexplained weight loss. Managed with insulin or diet."},
        {"id": "doc4", "text": "Hypertension (high blood pressure) is a condition where the force of the blood against artery walls is too high. Often has no symptoms. Managed with diet, exercise, and medication."},
        {"id": "doc5", "text": "Asthma is a respiratory condition marked by spasms in the bronchi of the lungs, causing difficulty in breathing. Triggers include allergens, cold air, and exercise. Treated with inhalers."},
        {"id": "doc6", "text": "Migraine is a severe, painful headache that can be preceded or accompanied by sensory warning signs such as flashes of light, blind spots, tingling in the arms and legs, nausea, vomiting, and increased sensitivity to light and sound."},
        {"id": "doc7", "text": "Vitamin D deficiency causes weak bones, fatigue, and muscle pain. It can be prevented by sun exposure, eating vitamin D-rich foods, and taking supplements."},
        {"id": "doc8", "text": "Iron deficiency anemia occurs when the body doesn't have enough iron to produce hemoglobin. Symptoms include extreme fatigue, weakness, pale skin, and cold hands/feet. Treated with iron supplements and iron-rich diet."},
        {"id": "doc9", "text": "A common cold is a viral infection of your nose and throat. Symptoms include a runny nose, sore throat, cough, congestion, slight body aches or a mild headache. It is self-treatable usually resolving in a week or two."},
        {"id": "doc10", "text": "Covid-19 is a contagious disease caused by severe acute respiratory syndrome coronavirus 2. Symptoms vary but often include fever, cough, headache, fatigue, breathing difficulties, and loss of smell and taste."}
    ]
    
    texts = [d["text"] for d in medical_data]
    ids = [d["id"] for d in medical_data]
    
    print(f"Adding {len(texts)} chunks to the collection...")
    collection.add(documents=texts, ids=ids)
    
    print("Database built successfully!")

if __name__ == "__main__":
    init_medical_encyclopedia()
