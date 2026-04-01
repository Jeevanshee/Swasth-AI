import chromadb
from chromadb.config import Settings
import ollama
import os

# Configuration
CHROMA_DB_PATH = r"d:\hackathon\swasth-ai\backend\chroma_db"
COLLECTION_NAME = "medical_encyclopedia"
EMBEDDING_MODEL = "nomic-embed-text"
LLM_MODEL = "llama3.2:1b"  # You can change to mistral, gemma, etc.

def query_rag_pipeline(query_text: str, top_k: int = 5):
    """
    Query the RAG pipeline with ChromaDB and Ollama
    
    Args:
        query_text: The user's question
        top_k: Number of similar chunks to retrieve
        
    Returns:
        dict with query, context, and response
    """
    
    # 1. Connect to ChromaDB
    print(f"Connecting to ChromaDB at: {CHROMA_DB_PATH}")
    client = chromadb.PersistentClient(path=CHROMA_DB_PATH)
    collection = client.get_collection(name=COLLECTION_NAME)
    
    # 2. Generate query embedding
    print(f"\nGenerating embedding for query: '{query_text}'")
    query_response = ollama.embeddings(model=EMBEDDING_MODEL, prompt=query_text)
    query_embedding = query_response['embedding']
    
    # 3. Query ChromaDB for similar vectors
    print(f"Searching for top {top_k} similar chunks...")
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        include=['documents', 'metadatas', 'distances']
    )
    
    # 4. Extract context from results
    contexts = results['documents'][0]  # List of matching documents
    metadatas = results['metadatas'][0]  # List of metadata
    distances = results['distances'][0]  # List of similarity scores
    
    print(f"\nFound {len(contexts)} relevant chunks:")
    for i, (ctx, meta, dist) in enumerate(zip(contexts, metadatas, distances)):
        print(f"  {i+1}. Page {meta['page_number']} (similarity: {1-dist:.3f})")
        print(f"     Preview: {ctx[:100]}...")
    
    # 5. Build context block
    context_block = "\n\n---\n\n".join(contexts)
    
    # 6. Create RAG prompt
    prompt = f"""You are a medical reference assistant. Use ONLY the context below to answer the question.
If the answer is not in the context, say "I don't have enough information to answer that question."

Context:
{context_block}

Question: {query_text}

Answer:"""
    
    # 7. Generate response with Ollama LLM
    print(f"\nGenerating response with {LLM_MODEL}...")
    llm_response = ollama.generate(model=LLM_MODEL, prompt=prompt)
    answer = llm_response['response']
    
    # 8. Return results
    return {
        "query": query_text,
        "contexts": contexts,
        "metadatas": metadatas,
        "distances": distances,
        "answer": answer
    }

def test_rag_pipeline():
    """Test the RAG pipeline with sample queries"""
    
    test_queries = [
        "What are the symptoms of hypertension?",
        "How is diabetes diagnosed?",
        "What causes malaria?"
    ]
    
    print("=" * 80)
    print("Testing RAG Pipeline with ChromaDB + Ollama")
    print("=" * 80)
    
    for i, query in enumerate(test_queries, 1):
        print(f"\n{'='*80}")
        print(f"Test Query {i}: {query}")
        print(f"{'='*80}")
        
        result = query_rag_pipeline(query, top_k=3)
        
        print(f"\n{'─'*80}")
        print("ANSWER:")
        print(f"{'─'*80}")
        print(result['answer'])
        print()

if __name__ == "__main__":
    # Run test queries
    test_rag_pipeline()
    
    # Interactive mode
    print("\n" + "="*80)
    print("Interactive Mode - Enter your medical questions (or 'quit' to exit)")
    print("="*80)
    
    while True:
        query = input("\nYour question: ").strip()
        if query.lower() in ['quit', 'exit', 'q']:
            print("Goodbye!")
            break
        
        if not query:
            continue
            
        result = query_rag_pipeline(query, top_k=5)
        print(f"\n{'─'*80}")
        print("ANSWER:")
        print(f"{'─'*80}")
        print(result['answer'])

