function test(){
    const auth = fetch("http://localhost:3000/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: 'raihan', pass: 'password123' }),
    })
    data = auth.json()
    console.log(data)
}
